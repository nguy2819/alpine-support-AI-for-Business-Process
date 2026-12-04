// Calls Claude for the three AI steps of the pipeline: extraction, reply drafting, and reply grading.
// Node only: reads prompt files from disk and needs ANTHROPIC_API_KEY. Used by the batch scripts
// and by the /api/analyze route; never imported by client components, so the key never reaches a browser.

import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { ExtractionSchema } from "../extractSchema";
import { POLICY_CLAUSES } from "../policy";
import type { RulesResult } from "../rules";
import type { Extraction, Order, TestCase } from "../types";

export const MODEL = "claude-opus-5-5";
export const PROMPT_VERSIONS = { extract: "extract_v3", reply: "reply_v1", judge: "judge_v1" } as const;
export type ExtractPrompt = "extract_v1" | "extract_v2" | "extract_v3";

// USD per million tokens for claude-opus-5-5 (cache writes 1.25x input, cache reads $0.20).
const PRICE = { input: 4, output: 20, cacheWrite: 5, cacheRead: 0.2 };

const read = (...parts: string[]) => fs.readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), ...parts), "utf-8");

// Static paths so Next.js file tracing bundles these with the API route.
const files = {
  extract_v1: () => read("prompts", "extract_v1.txt"),
  extract_v2: () => read("prompts", "extract_v2.txt"),
  extract_v3: () => read("prompts", "extract_v3.txt"),
  reply: () => read("prompts", "reply_v1.txt"),
  judge: () => read("prompts", "judge_v1.txt"),
  policy: () => read("data", "policy.md"),
  orders: () => read("data", "orders.json"),
};

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set.");
  client ??= new Anthropic({ maxRetries: 4 });
  return client;
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
  costUsd: number;
}

export const emptyUsage = (): Usage => ({
  inputTokens: 0,
  outputTokens: 0,
  cacheWriteTokens: 0,
  cacheReadTokens: 0,
  costUsd: 0,
});

export function addUsage(a: Usage, b: Usage): Usage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
    cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
    costUsd: a.costUsd + b.costUsd,
  };
}

function usageOf(u: Anthropic.Beta.BetaUsage): Usage {
  const cacheWrite = u.cache_creation_input_tokens ?? 0;
  const cacheRead = u.cache_read_input_tokens ?? 0;
  const cost =
    (u.input_tokens * PRICE.input +
      u.output_tokens * PRICE.output +
      cacheWrite * PRICE.cacheWrite +
      cacheRead * PRICE.cacheRead) /
    1_000_000;
  return {
    inputTokens: u.input_tokens,
    outputTokens: u.output_tokens,
    cacheWriteTokens: cacheWrite,
    cacheReadTokens: cacheRead,
    costUsd: cost,
  };
}

/** The same policy and order data go first in every request, so they are written to the cache once and reused. */
function system(instructions: string, apiNote: string): Anthropic.Beta.BetaTextBlockParam[] {
  return [
    {
      type: "text",
      text: `${instructions}\n\n<policy.md>\n${files.policy()}\n</policy.md>\n\n<orders.json>\n${files.orders()}\n</orders.json>\n\n${apiNote}`,
      cache_control: { type: "ephemeral" },
    },
  ];
}

async function callParsed<T>(
  schema: z.ZodType<T>,
  params: {
    system: Anthropic.Beta.BetaTextBlockParam[];
    user: string;
    effort: "low" | "medium";
    maxTokens: number;
  },
): Promise<{ data: T; usage: Usage }> {
  const response = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: params.maxTokens,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: params.system,
    messages: [{ role: "user", content: params.user }],
    output_config: { effort: params.effort, format: betaZodOutputFormat(schema) },
  });
  const usage = usageOf(response.usage);
  if (response.stop_reason === "refusal") throw new Error("The model declined this request.");
  if (response.stop_reason === "max_tokens") throw new Error("The response hit the token limit.");
  if (!response.parsed_output) throw new Error("The response did not match the expected format.");
  return { data: response.parsed_output, usage };
}

const caseBlock = (tc: TestCase) =>
  `case_id: ${tc.case_id}\nreceived_date: ${tc.received_date}\n<customer_message>\n${tc.message}\n</customer_message>`;

// ---------- 1. Extraction ----------

const EXTRACT_API_NOTE = `API MODE: This request contains exactly one case. Return a single JSON object for it with the fields listed under OUTPUT, without case_id. The response format is enforced, so this replaces the instruction to return an array.`;

export async function extractCase(
  tc: TestCase,
  prompt: ExtractPrompt = PROMPT_VERSIONS.extract,
): Promise<{ extraction: Extraction; usage: Usage }> {
  const { data, usage } = await callParsed(ExtractionSchema, {
    system: system(files[prompt](), EXTRACT_API_NOTE),
    user: caseBlock(tc),
    effort: "low",
    maxTokens: 4000,
  });
  // The schema's 0-1 range is not enforced by the API, so clamp it here.
  return { extraction: { ...data, confidence: Math.min(1, Math.max(0, data.confidence)) }, usage };
}

// ---------- 2. Reply drafting ----------

function decisionBlock(order: Order | null, rules: RulesResult): string {
  const clauses = rules.clauses.map((c) => `- §${c}: ${POLICY_CLAUSES[c]}`).join("\n") || "- none";
  const escalations = rules.escalations.map((e) => `- ${e.code}: ${e.reason}`).join("\n") || "- none";
  return [
    `<order>\n${order ? JSON.stringify(order, null, 2) : "No matching order was found."}\n</order>`,
    `<decision>`,
    `decision: ${rules.decision}`,
    `reasons:\n${rules.reasons.map((r) => `- ${r}`).join("\n")}`,
    `policy clauses:\n${clauses}`,
    `supervisor review required: ${rules.escalate ? "yes" : "no"}`,
    `escalation triggers:\n${escalations}`,
    `</decision>`,
  ].join("\n");
}

const ReplySchema = z.object({ reply: z.string() });

export async function draftReply(
  tc: TestCase,
  order: Order | null,
  rules: RulesResult,
): Promise<{ reply: string; usage: Usage }> {
  const { data, usage } = await callParsed(ReplySchema, {
    system: system(files.reply(), "Return the email text in the reply field."),
    user: `${caseBlock(tc)}\n\n${decisionBlock(order, rules)}`,
    effort: "low",
    maxTokens: 4000,
  });
  return { reply: data.reply.trim(), usage };
}

// ---------- 3. Reply grading (LLM as judge) ----------

const Criterion = z.object({ pass: z.boolean(), reason: z.string() });
export const JudgeSchema = z.object({
  correct_decision: Criterion,
  policy_grounded: Criterion,
  no_hallucination: Criterion,
  asks_needed_info: Criterion,
  escalation_handled: Criterion,
  tone: Criterion,
});
export type Judgement = z.infer<typeof JudgeSchema>;
export const JUDGE_CRITERIA = Object.keys(JudgeSchema.shape) as (keyof Judgement)[];

export async function judgeReply(
  tc: TestCase,
  order: Order | null,
  rules: RulesResult,
  reply: string,
): Promise<{ judgement: Judgement; usage: Usage }> {
  const { data, usage } = await callParsed(JudgeSchema, {
    system: system(files.judge(), "Return one object with a pass and reason for every criterion."),
    user: `${caseBlock(tc)}\n\n${decisionBlock(order, rules)}\n\n<draft_reply>\n${reply}\n</draft_reply>`,
    effort: "medium",
    maxTokens: 6000,
  });
  return { judgement: data, usage };
}
