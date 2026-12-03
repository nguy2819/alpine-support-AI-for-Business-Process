// Runs scored outside this repo, kept as a summary because their raw outputs were not saved.
// Source: "AI Evaluation/eval-summary.csv" (Danny, manual ChatGPT runs with prompt v1, Oct 2026).

export interface ExternalGroup {
  group: string;
  description: string;
  runs: number;
  bothCorrect: number[];
  total: number;
  decisionConsistent: number;
  extractionConsistent: number;
}

export const EXTERNAL_GROUPS: ExternalGroup[] = [
  {
    group: "v1-chatgpt",
    description: "ChatGPT in the chat window, prompt v1, all 25 cases in one message (manual)",
    runs: 2,
    bothCorrect: [15, 22],
    total: 25,
    decisionConsistent: 16,
    extractionConsistent: 8,
  },
];
