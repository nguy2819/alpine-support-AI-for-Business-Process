import type { Extraction } from "../types";

/** Response of POST /api/analyze. Browser-safe: types only. */
export interface LiveResult {
  caseId: string;
  model: string;
  extraction: Extraction;
  reply: string;
  ms: number;
  costUsd: number;
  cached: boolean;
}
