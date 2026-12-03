// Live demo: runs the real pipeline (Claude extraction -> rules -> Claude reply) for one of the 25 demo cases.
//
// Guardrails, so the API key can only be used for this demo:
// - The key lives in a server environment variable and is never sent to the browser.
// - Callers can only pick a known case ID. They cannot send their own text or prompt, so the
//   endpoint cannot be used as a general chatbot.
// - Only same-origin browser requests are accepted.
// - Per-visitor and per-server rate limits, and a short-lived cache of results per case.
// - Output size is capped by max_tokens. The hard ceiling on spend is the limit set in the Claude Console.

import "server-only";
import { findOrder, testCases } from "@/lib/data";
import { rulesFromExtraction } from "@/lib/evaluate";
import { addUsage, draftReply, extractCase, MODEL } from "@/lib/ai/claude";
import type { LiveResult } from "@/lib/ai/liveTypes";

export const maxDuration = 60;

const PER_VISITOR = { limit: 5, windowMs: 10 * 60 * 1000 };
const PER_SERVER = { limit: 60, windowMs: 60 * 60 * 1000 };
const CACHE_MS = 10 * 60 * 1000;

const visitorHits = new Map<string, number[]>();
let serverHits: number[] = [];
const recent = new Map<string, { at: number; body: LiveResult }>();


const json = (body: unknown, status = 200) => Response.json(body, { status });

function allow(hits: number[], limit: number, windowMs: number, now: number): number[] | null {
  const fresh = hits.filter((t) => now - t < windowMs);
  return fresh.length >= limit ? null : [...fresh, now];
}

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return json({ error: "Live AI is turned off on this deployment." }, 503);
  }

  // Browsers send these headers on fetch(); a cross-site page or a plain script won't match.
  const site = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (site !== "same-origin" || !origin || !host || new URL(origin).host !== host) {
    return json({ error: "Requests are only accepted from this website." }, 403);
  }

  let caseId: unknown;
  try {
    ({ caseId } = (await request.json()) as { caseId?: unknown });
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const tc = testCases.find((c) => c.case_id === caseId);
  if (!tc) return json({ error: "Unknown case." }, 400);

  const now = Date.now();
  const hit = recent.get(tc.case_id);
  if (hit && now - hit.at < CACHE_MS) return json({ ...hit.body, cached: true });

  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const nextVisitor = allow(visitorHits.get(visitor) ?? [], PER_VISITOR.limit, PER_VISITOR.windowMs, now);
  const nextServer = allow(serverHits, PER_SERVER.limit, PER_SERVER.windowMs, now);
  if (!nextVisitor || !nextServer) {
    return json({ error: "The live demo is busy. Please try again in a few minutes." }, 429);
  }
  visitorHits.set(visitor, nextVisitor);
  serverHits = nextServer;

  try {
    const started = Date.now();
    const extracted = await extractCase(tc);
    const rules = rulesFromExtraction(tc, extracted.extraction);
    const drafted = await draftReply(tc, findOrder(extracted.extraction.order_id), rules);
    const body: LiveResult = {
      caseId: tc.case_id,
      model: MODEL,
      extraction: extracted.extraction,
      reply: drafted.reply,
      ms: Date.now() - started,
      costUsd: addUsage(extracted.usage, drafted.usage).costUsd,
      cached: false,
    };
    recent.set(tc.case_id, { at: Date.now(), body });
    return json(body);
  } catch (err) {
    console.error("live analyze failed", err);
    return json({ error: "The AI call failed. Please try again." }, 502);
  }
}
