// Runs the extraction prompt through the Claude API, one call per case, and scores each run
// exactly like a manual run. Costs money: every case is one API call.
//
// Usage:
//   npm run claude:extract -- --runs 5                 (prompt v3, labels v3-claude-opus-run1..run5)
//   npm run claude:extract -- --runs 5 --prompt v2     (labels v2-claude-opus-run1..run5)
//   npm run claude:extract -- --runs 1 --cases TC01    (quick test, label ends in -test)
//   npm run claude:extract -- --runs 2 --start 6       (adds run6 and run7)
//   npm run claude:extract -- --runs 3 --prompt v1     (labels v1-claude-opus-run1..run3)

import fs from "node:fs";
import path from "node:path";
import { testCases } from "../lib/data";
import { pct } from "../lib/evaluate";
import {
  addUsage,
  emptyUsage,
  extractCase,
  MODEL,
  type Usage,
} from "../lib/ai/claude";
import { consistencyOf, scoreRun } from "../lib/manualEval";
import { readRunResults, resultPath } from "../lib/manualResults";

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

const runs = Number(arg("runs") ?? 1);
const start = Number(arg("start") ?? 1);
const onlyCases = arg("cases")?.split(",");
const PROMPTS = { v1: "extract_v1", v2: "extract_v2", v3: "extract_v3" } as const;
const promptArg = (arg("prompt") ?? "v3") as keyof typeof PROMPTS;
if (!(promptArg in PROMPTS)) throw new Error(`Unknown --prompt ${promptArg}. Use v1, v2 or v3.`);
const prompt = PROMPTS[promptArg];
const prefix = arg("prefix") ?? `${promptArg}-claude-opus`;
const cases = onlyCases
  ? testCases.filter((c) => onlyCases.includes(c.case_id))
  : testCases;
const CONCURRENCY = 5;

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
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
  let total: Usage = emptyUsage();

  for (let r = start; r < start + runs; r++) {
    const label = onlyCases ? `${prefix}-test` : `${prefix}-run${r}`;
    const started = Date.now();
    console.log(
      `\n${label}: ${cases.length} case(s) on ${MODEL}, prompt ${prompt}`,
    );

    let runUsage = emptyUsage();
    const items = await mapLimit(cases, CONCURRENCY, async (tc) => {
      try {
        const { extraction, usage } = await extractCase(tc, prompt);
        runUsage = addUsage(runUsage, usage);
        process.stdout.write(".");
        return { case_id: tc.case_id, ...extraction };
      } catch (err) {
        process.stdout.write("x");
        console.error(
          `\n  ${tc.case_id} failed: ${err instanceof Error ? err.message : String(err)}`,
        );
        return null; // scored as a missing case
      }
    });
    total = addUsage(total, runUsage);

    const raw = JSON.stringify(items.filter(Boolean), null, 2);
    const rawFile = path.join("results", "raw", `${label}.json`);
    fs.mkdirSync(path.dirname(rawFile), { recursive: true });
    fs.writeFileSync(rawFile, `${raw}\n`);

    const scored = scoreRun(
      label,
      `Claude API · ${MODEL} · ${prompt} · one call per case · ${new Date().toISOString().slice(0, 10)}`,
      raw,
      cases,
    );
    // Partial test runs stay out of results/ so they do not appear on the website.
    if (!onlyCases)
      fs.writeFileSync(
        resultPath(label),
        `${JSON.stringify(scored, null, 2)}\n`,
      );

    const n = scored.total;
    console.log(
      `\n  decision ${scored.decisionCorrect}/${n} · escalate ${scored.escalateCorrect}/${n} · both ${scored.bothCorrect}/${n}` +
        ` · ${((Date.now() - started) / 1000).toFixed(0)}s · $${runUsage.costUsd.toFixed(3)}` +
        ` (cache read ${runUsage.cacheReadTokens} tok, written ${runUsage.cacheWriteTokens} tok)`,
    );
  }

  if (!onlyCases) {
    const group = readRunResults().filter((r) =>
      r.label.startsWith(`${prefix}-run`),
    );
    const c = consistencyOf(group);
    if (c.decisionConsistent !== null) {
      console.log(`\nConsistency across ${c.runs} runs of ${prefix}:`);
      console.log(
        `  decision + escalate: ${c.decisionConsistent}/${c.total} (${pct(c.decisionConsistent, c.total)})`,
      );
      console.log(
        `  all fields:          ${c.extractionConsistent}/${c.total} (${pct(c.extractionConsistent!, c.total)})`,
      );
    }
  }
  console.log(`\nTotal cost this command: $${total.costUsd.toFixed(3)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
