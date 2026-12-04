import { EXTERNAL_GROUPS } from "@/lib/baselines";
import { pct } from "@/lib/evaluate";
import { consistencyOf, type RunResult } from "@/lib/manualEval";
import type { Judgement, ReplyRun } from "@/lib/replyResults";
import { Mark } from "@/components/run-report";

interface GroupRow {
  group: string;
  description: string;
  runs: number;
  total: number;
  bothMin: number;
  bothMax: number;
  bothMean: number;
  /** Cases whose decision and escalation were correct in every run of the group; null when unknown. */
  correctEveryRun: number | null;
  decisionConsistent: number | null;
  extractionConsistent: number | null;
}

const DESCRIPTIONS: Record<string, string> = {
  "v1-claude-opus": "Claude Opus 5.5 via API, prompt v1, one call per case (automated)",
  "v2-claude-opus": "Claude Opus 5.5 via API, prompt v2, one call per case (automated)",
  "v3-claude-opus": "Claude Opus 5.5 via API, prompt v3 (injection and partly-opened fixes), one call per case (automated)",
};

function groupRows(runs: RunResult[]): GroupRow[] {
  const groups = [...new Set(runs.map((r) => r.group))];
  const local = groups.map((g) => {
    const rs = runs.filter((r) => r.group === g);
    const both = rs.map((r) => r.bothCorrect);
    const c = consistencyOf(rs);
    const caseIds = rs[0].cases.map((x) => x.caseId);
    const correctEveryRun = caseIds.filter((id) =>
      rs.every((r) => {
        const x = r.cases.find((y) => y.caseId === id);
        return !!x && x.decisionCorrect && x.escalateCorrect;
      }),
    ).length;
    return {
      group: g,
      description: DESCRIPTIONS[g] ?? rs[0].sourceFile,
      runs: rs.length,
      total: rs[0].total,
      bothMin: Math.min(...both),
      bothMax: Math.max(...both),
      bothMean: both.reduce((a, b) => a + b, 0) / both.length,
      correctEveryRun,
      decisionConsistent: c.decisionConsistent,
      extractionConsistent: c.extractionConsistent,
    };
  });
  const external = EXTERNAL_GROUPS.map((g) => ({
    group: g.group,
    description: g.description,
    runs: g.runs,
    total: g.total,
    bothMin: Math.min(...g.bothCorrect),
    bothMax: Math.max(...g.bothCorrect),
    bothMean: g.bothCorrect.reduce((a, b) => a + b, 0) / g.bothCorrect.length,
    // Per-case results of these runs were not kept, so this cannot be computed.
    correctEveryRun: null,
    decisionConsistent: g.decisionConsistent,
    extractionConsistent: g.extractionConsistent,
  }));
  return [...external, ...local];
}

const cell = (n: number | null, total: number) => (n === null ? "n/a" : `${pct(n, total)} (${n}/${total})`);

export function ExperimentSummary({ runs }: { runs: RunResult[] }) {
  const rows = groupRows(runs);
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full min-w-[760px] text-sm">
        <thead className="bg-slate-50 text-left text-xs text-slate-500">
          <tr>
            <th className="px-3 py-2">Configuration</th>
            <th className="px-3 py-2">Runs</th>
            <th className="px-3 py-2">Decision + escalation correct</th>
            <th className="px-3 py-2">Correct in every run</th>
            <th className="px-3 py-2">Same decision every run</th>
            <th className="px-3 py-2">All fields identical every run</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => (
            <tr key={r.group}>
              <td className="px-3 py-2">
                <span className="font-mono text-xs font-semibold">{r.group}</span>
                <span className="block text-xs text-slate-500">{r.description}</span>
              </td>
              <td className="px-3 py-2 tabular-nums">{r.runs}</td>
              <td className="px-3 py-2 tabular-nums">
                {pct(Math.round(r.bothMean * 10) / 10, r.total)} avg
                <span className="block text-xs text-slate-500">
                  range {r.bothMin}–{r.bothMax} of {r.total}
                </span>
              </td>
              <td className="px-3 py-2 tabular-nums">
                <span className={r.correctEveryRun === r.total ? "font-semibold text-emerald-700" : ""}>
                  {cell(r.correctEveryRun, r.total)}
                </span>
              </td>
              <td className="px-3 py-2 tabular-nums">{cell(r.decisionConsistent, r.total)}</td>
              <td className="px-3 py-2 tabular-nums">{cell(r.extractionConsistent, r.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const CRITERIA: [string, string][] = [
  ["correct_decision", "States the rules decision correctly"],
  ["policy_grounded", "Only promises what the policy allows"],
  ["no_hallucination", "No invented facts"],
  ["asks_needed_info", "Asks for exactly the information needed"],
  ["escalation_handled", "Handles supervisor review correctly"],
  ["tone", "Polite, clear tone"],
];

export function ReplyQuality({ run }: { run: ReplyRun }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Replies passing all 6 criteria</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums text-emerald-700">{pct(run.allPass, run.graded)}</p>
          <p className="text-xs text-slate-500 tabular-nums">
            {run.allPass} / {run.graded} replies
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 sm:col-span-2">
          <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {CRITERIA.map(([k, label]) => (
              <li key={k} className="flex justify-between gap-3">
                <span className="text-slate-600">{label}</span>
                <span className="tabular-nums">
                  {run.passCounts[k]}/{run.graded}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-500">
            Drafted and graded by {run.model} (prompts {run.prompts.reply}, {run.prompts.judge}) from the extractions of{" "}
            <span className="font-mono">{run.sourceRun}</span>. Cost ${run.costUsd.toFixed(2)}.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-500">
            <tr>
              <th className="px-3 py-2">Case</th>
              <th className="px-3 py-2">Decision</th>
              <th className="px-3 py-2">Grade</th>
              <th className="px-3 py-2">Draft reply</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 align-top">
            {run.cases.map((c) => {
              const failed = c.judgement ? CRITERIA.filter(([k]) => !c.judgement![k as keyof Judgement].pass) : [];
              return (
                <tr key={c.caseId} className={failed.length || c.error ? "bg-rose-50" : ""}>
                  <td className="px-3 py-2 font-mono text-xs font-semibold">{c.caseId}</td>
                  <td className="px-3 py-2 text-xs whitespace-nowrap">
                    {c.decision?.replace(/_/g, " ") ?? "—"}
                    {c.escalate && <span className="block text-amber-700">supervisor review</span>}
                  </td>
                  <td className="px-3 py-2 text-xs">
                    {c.error ? (
                      <span className="text-rose-700">{c.error}</span>
                    ) : failed.length === 0 ? (
                      <span>
                        <Mark ok /> all 6 pass
                      </span>
                    ) : (
                      failed.map(([k, label]) => (
                        <p key={k} className="text-rose-800">
                          <Mark ok={false} /> {label}: {c.judgement![k as keyof Judgement].reason}
                        </p>
                      ))
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {c.reply && (
                      <details>
                        <summary className="cursor-pointer text-xs text-slate-600">Show reply</summary>
                        <p className="mt-1 text-xs whitespace-pre-wrap text-slate-800">{c.reply}</p>
                      </details>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
