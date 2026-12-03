// Drafts a reply for every case with Claude, then grades each draft with a second Claude call
// (LLM as judge) against the rubric in prompts/judge_v1.txt. Costs money: two API calls per case.
//
// Usage:
//   npm run claude:replies                               (uses extractions from v2-claude-opus-run1)
//   npm run claude:replies -- --from v2-claude-opus-run2
//   npm run claude:replies -- --cases TC01,TC12           (quick test, not saved)

import fs from "node:fs";
import path from "node:path";
import { findOrder, testCases } from "../lib/data";
import { rulesFromExtraction } from "../lib/evaluate";
import {
  addUsage,
  draftReply,
  emptyUsage,
  JUDGE_CRITERIA,
  judgeReply,
  MODEL,
  PROMPT_VERSIONS,
  type Usage,
} from "../lib/ai/claude";
import type { RunResult } from "../lib/manualEval";
import { replyPath, type ReplyCase, type ReplyRun } from "../lib/replyResults";
import { resultPath } from "../lib/manualResults";

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

const from = arg("from") ?? "v2-claude-opus-run1";
const onlyCases = arg("cases")?.split(",");
const CONCURRENCY = 5;

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

async function main() {
  if (!fs.existsSync(resultPath(from))) throw new Error(`No scored run ${from}. Run npm run claude:extract first.`);
  const source = JSON.parse(fs.readFileSync(resultPath(from), "utf-8")) as RunResult;
  const cases = onlyCases ? testCases.filter((c) => onlyCases.includes(c.case_id)) : testCases;

  let usage: Usage = emptyUsage();
  const started = Date.now();
  console.log(`Drafting and grading ${cases.length} replies on ${MODEL}, extractions from ${from}`);

  const results = await mapLimit(cases, CONCURRENCY, async (tc): Promise<ReplyCase> => {
    const extraction = source.cases.find((c) => c.caseId === tc.case_id)?.extraction;
    if (!extraction) {
      process.stdout.write("-");
      return { caseId: tc.case_id, error: "No valid extraction in the source run.", reply: null, judgement: null, decision: null, escalate: null };
    }
    const order = findOrder(extraction.order_id);
    const rules = rulesFromExtraction(tc, extraction);
    try {
      const drafted = await draftReply(tc, order, rules);
      const judged = await judgeReply(tc, order, rules, drafted.reply);
      usage = addUsage(usage, addUsage(drafted.usage, judged.usage));
      process.stdout.write(".");
      return {
        caseId: tc.case_id,
        error: null,
        decision: rules.decision,
        escalate: rules.escalate,
        reply: drafted.reply,
        judgement: judged.judgement,
      };
    } catch (err) {
      process.stdout.write("x");
      return {
        caseId: tc.case_id,
        error: err instanceof Error ? err.message : String(err),
        decision: rules.decision,
        escalate: rules.escalate,
        reply: null,
        judgement: null,
      };
    }
  });

  const graded = results.filter((r) => r.judgement);
  const passCounts = Object.fromEntries(
    JUDGE_CRITERIA.map((k) => [k, graded.filter((r) => r.judgement![k].pass).length]),
  ) as Record<string, number>;
  const allPass = graded.filter((r) => JUDGE_CRITERIA.every((k) => r.judgement![k].pass)).length;

  const run: ReplyRun = {
    label: `replies-${from}`,
    sourceRun: from,
    model: MODEL,
    prompts: { reply: PROMPT_VERSIONS.reply, judge: PROMPT_VERSIONS.judge },
    generatedAt: new Date().toISOString(),
    total: cases.length,
    graded: graded.length,
    allPass,
    passCounts,
    costUsd: usage.costUsd,
    cases: results,
  };

  console.log(`\n\n${graded.length}/${cases.length} replies graded · ${((Date.now() - started) / 1000).toFixed(0)}s · $${usage.costUsd.toFixed(3)}`);
  for (const k of JUDGE_CRITERIA) console.log(`  ${k.padEnd(20)} ${passCounts[k]}/${graded.length}`);
  console.log(`  ${"all criteria".padEnd(20)} ${allPass}/${graded.length}`);

  const failed = graded.filter((r) => JUDGE_CRITERIA.some((k) => !r.judgement![k].pass));
  for (const r of failed) {
    const misses = JUDGE_CRITERIA.filter((k) => !r.judgement![k].pass);
    console.log(`\n${r.caseId} failed: ${misses.join(", ")}`);
    for (const k of misses) console.log(`  - ${k}: ${r.judgement![k].reason}`);
  }
  for (const r of results.filter((x) => x.error)) console.log(`\n${r.caseId} error: ${r.error}`);

  if (onlyCases) {
    for (const r of results) console.log(`\n--- ${r.caseId} (${r.decision}${r.escalate ? ", escalate" : ""}) ---\n${r.reply}`);
    console.log("\nTest run: not saved.");
    return;
  }
  const out = replyPath(run.label);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${JSON.stringify(run, null, 2)}\n`);
  console.log(`\nSaved ${path.relative(process.cwd(), out)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
