// Saved reply drafts and their grades. Types are browser-safe; the reader uses fs and runs on the server only.
import fs from "node:fs";
import path from "node:path";
import type { Decision } from "./types";

export interface Criterion {
  pass: boolean;
  reason: string;
}

export type Judgement = Record<
  "correct_decision" | "policy_grounded" | "no_hallucination" | "asks_needed_info" | "escalation_handled" | "tone",
  Criterion
>;

export interface ReplyCase {
  caseId: string;
  error: string | null;
  decision: Decision | null;
  escalate: boolean | null;
  reply: string | null;
  judgement: Judgement | null;
}

export interface ReplyRun {
  label: string;
  sourceRun: string;
  model: string;
  prompts: { reply: string; judge: string };
  generatedAt: string;
  total: number;
  graded: number;
  allPass: number;
  passCounts: Record<string, number>;
  costUsd: number;
  cases: ReplyCase[];
}

const REPLIES_DIR = path.join(process.cwd(), "results", "replies");

export const replyPath = (label: string) => path.join(REPLIES_DIR, `${label}.json`);

export function readReplyRuns(): ReplyRun[] {
  if (!fs.existsSync(REPLIES_DIR)) return [];
  return fs
    .readdirSync(REPLIES_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(REPLIES_DIR, f), "utf-8")) as ReplyRun);
}
