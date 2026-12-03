import { CaseWorkspace, type CaseView, type RunViews } from "@/components/case-workspace";
import { findOrder, referenceExtraction, testCases } from "@/lib/data";
import { rulesFromExtraction } from "@/lib/evaluate";
import type { RunResult } from "@/lib/manualEval";
import { readRunResults } from "@/lib/manualResults";
import { readReplyRuns, type ReplyRun } from "@/lib/replyResults";

function viewsFor(run: RunResult | null, replies: ReplyRun | undefined): CaseView[] {
  return testCases.map((tc) => {
    const ai = run?.cases.find((c) => c.caseId === tc.case_id) ?? null;
    const reference = referenceExtraction(tc);
    const extraction = ai?.extraction ?? reference;
    return {
      testCase: tc,
      order: findOrder(extraction.order_id),
      extraction,
      reference,
      ai,
      rules: rulesFromExtraction(tc, extraction),
      reply: replies?.cases.find((c) => c.caseId === tc.case_id && c.reply) ?? null,
    };
  });
}

export default function Home() {
  const replyRuns = readReplyRuns();
  // Runs with AI-drafted replies come first, so the workspace opens on the full pipeline.
  const results = readRunResults().sort(
    (a, b) =>
      Number(replyRuns.some((r) => r.sourceRun === b.label)) - Number(replyRuns.some((r) => r.sourceRun === a.label)),
  );
  const runs: RunViews[] = results.length
    ? results.map((r) => ({
        label: r.label,
        views: viewsFor(
          r,
          replyRuns.find((x) => x.sourceRun === r.label),
        ),
      }))
    : [{ label: null, views: viewsFor(null, undefined) }];

  return <CaseWorkspace runs={runs} replyModel={replyRuns[0]?.model ?? null} />;
}
