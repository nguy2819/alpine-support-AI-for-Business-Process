"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Backpack,
  BedDouble,
  Bold,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Droplet,
  ExternalLink,
  FileText,
  Flame,
  Flashlight,
  Footprints,
  HelpCircle,
  Italic,
  Link2,
  List,
  ListOrdered,
  Mail,
  MoreHorizontal,
  Mountain,
  MountainSnow,
  Package,
  RotateCcw,
  Send,
  Shield,
  ShieldCheck,
  Shirt,
  Sparkles,
  Tent,
  ThumbsDown,
  ThumbsUp,
  Truck,
  User,
  Users,
  UtensilsCrossed,
  Wallet,
  Watch,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  customerProfile,
  draftReply,
  fmtDate,
  humanize,
  ISSUE_TITLE,
  policyChecks,
  priorityOf,
  recommendation,
  summaryBullets,
  usd,
  type Check as PolicyCheck,
  type Priority,
} from "@/lib/caseInsights";
import { POLICY_CLAUSES } from "@/lib/policy";
import type { RulesResult } from "@/lib/rules";
import type { ScoredCase } from "@/lib/manualEval";
import type { Decision, Extraction, Order, TestCase } from "@/lib/types";

export interface CaseView {
  testCase: TestCase;
  order: Order | null;
  /** Drives the rules: the AI extraction if valid, else the answer key. */
  extraction: Extraction;
  reference: Extraction;
  ai: ScoredCase | null;
  rules: RulesResult;
}

export interface RunViews {
  label: string | null;
  views: CaseView[];
}

type CaseStatus = "open" | "waiting" | "resolved";
type Approval = "none" | "requested" | "approved";
type Feedback = "helpful" | "correction";
interface AuditEntry {
  at: string;
  text: string;
}

const STATUS_LABEL: Record<CaseStatus, string> = { open: "Open", waiting: "Waiting", resolved: "Resolved" };
const STATUS_STYLE: Record<CaseStatus, string> = {
  open: "bg-brand-50 text-brand-700",
  waiting: "bg-amber-50 text-amber-700",
  resolved: "bg-gray-100 text-gray-600",
};
const PRIORITY_STYLE: Record<Priority, string> = {
  High: "bg-amber-100 text-amber-800",
  Medium: "bg-amber-50 text-amber-700",
  Low: "bg-gray-100 text-gray-600",
};
const DECISION_LABEL: Record<Decision, string> = {
  eligible: "Policy eligible",
  ineligible: "Not eligible",
  needs_info: "Needs more info",
};
const DECISION_PILL: Record<Decision, string> = {
  eligible: "bg-brand-100 text-brand-800",
  ineligible: "bg-rose-100 text-rose-800",
  needs_info: "bg-amber-100 text-amber-800",
};
const CATEGORY_ICON: Record<string, LucideIcon> = {
  packs: Backpack,
  tents: Tent,
  apparel: Shirt,
  hiking: Mountain,
  footwear: Footprints,
  cooking: Flame,
  sleep: BedDouble,
  lighting: Flashlight,
  water: Droplet,
  electronics: Watch,
  food: UtensilsCrossed,
  climbing: MountainSnow,
};

const nowLabel = () =>
  new Date().toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function Badge({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${className}`}>
      {children}
    </span>
  );
}

function Panel({
  icon: Icon,
  title,
  aside,
  children,
}: {
  icon: LucideIcon;
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold text-gray-900">
          <Icon className="h-5 w-5 text-gray-700" strokeWidth={1.75} />
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function CheckRow({ check }: { check: PolicyCheck }) {
  const Icon = check.ok === true ? Check : check.ok === false ? X : HelpCircle;
  const color = check.ok === true ? "text-brand-600" : check.ok === false ? "text-rose-600" : "text-amber-600";
  return (
    <li className="flex items-start gap-2.5 text-sm text-gray-800">
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} strokeWidth={2.5} />
      {check.label}
    </li>
  );
}

export function CaseWorkspace({ runs }: { runs: RunViews[] }) {
  const [runIndex, setRunIndex] = useState(0);
  const run = runs[runIndex] ?? runs[0];
  const cases = run.views;

  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [tab, setTab] = useState<CaseStatus>("open");
  const [newestFirst, setNewestFirst] = useState(true);
  const [statuses, setStatuses] = useState<Record<string, CaseStatus>>({});
  const [approvals, setApprovals] = useState<Record<string, Approval>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, Feedback>>({});
  const [audit, setAudit] = useState<Record<string, AuditEntry[]>>({});
  const [replyTab, setReplyTab] = useState<"reply" | "note">("reply");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const statusOf = (cid: string) => statuses[cid] ?? "open";
  const counts = { open: 0, waiting: 0, resolved: 0 };
  for (const c of cases) counts[statusOf(c.testCase.case_id)]++;

  const listed = cases
    .filter((c) => statusOf(c.testCase.case_id) === tab)
    .sort((a, b) => {
      const byDate = a.testCase.received_date.localeCompare(b.testCase.received_date);
      const order = byDate || a.testCase.case_id.localeCompare(b.testCase.case_id);
      return newestFirst ? -order : order;
    });

  const current = cases.find((c) => c.testCase.case_id === selectedId) ?? listed[0] ?? cases[0];
  if (!current) return null;

  const { testCase, order, extraction: ex, rules, ai } = current;
  const id = testCase.case_id;
  const status = statusOf(id);
  const approval = approvals[id] ?? "none";
  const customer = customerProfile(testCase.customer_email, order);
  const firstName = customer.name.split(" ")[0];
  const suggested = draftReply(firstName, order, ex, rules);
  const draft = drafts[id] ?? suggested;
  const checks = policyChecks(order, ex, rules, testCase.received_date);
  const needsSupervisor = rules.escalate || approval !== "none";
  const canSend = !needsSupervisor || approval === "approved";
  const aiFailed = !!run.label && !ai?.extraction;

  const log = (text: string) =>
    setAudit((prev) => ({ ...prev, [id]: [...(prev[id] ?? []), { at: nowLabel(), text }] }));
  const setStatus = (s: CaseStatus) => {
    setSelectedId(id); // keep this case on screen after it leaves the current tab
    setStatuses((prev) => ({ ...prev, [id]: s }));
  };
  const setApproval = (a: Approval) => setApprovals((prev) => ({ ...prev, [id]: a }));

  const escalate = () => {
    setApproval("requested");
    setStatus("waiting");
    log("Agent escalated the case to a supervisor.");
  };
  const supervisorApprove = () => {
    setApproval("approved");
    setStatus("open");
    log("Supervisor (Morgan Chen) approved the recommendation.");
  };
  const sendAndResolve = () => {
    setStatus("resolved");
    log(draft === suggested ? "Agent sent the suggested reply and resolved the case." : "Agent edited and sent the reply, then resolved the case.");
  };
  const reopen = () => {
    setStatus("open");
    log("Agent reopened the case.");
  };
  const selectTab = (t: CaseStatus) => {
    setTab(t);
    setSelectedId(undefined); // show the first case in the new tab
  };

  const done = status === "resolved";
  const steps: { title: string; sub: string; state: "done" | "warn" | "current" }[] = [
    { title: "Understand", sub: "Capture request", state: aiFailed ? "warn" : "done" },
    { title: "Verify", sub: "Check order & account", state: order && rules.item ? "done" : "warn" },
    { title: "Apply policy", sub: "Determine resolution", state: rules.decision === "needs_info" ? "warn" : "done" },
    { title: "Review reply", sub: "Confirm and send", state: done ? "done" : "current" },
  ];

  return (
    <div className="flex flex-1 flex-col lg:h-[calc(100vh-4rem)] lg:flex-row lg:overflow-hidden">
      {/* Inbox */}
      <aside className="flex flex-col border-b border-gray-200 lg:w-[300px] lg:shrink-0 lg:border-r lg:border-b-0">
        <div className="px-4 pt-5 pb-3">
          <div className="flex items-center justify-between">
            <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
              Inbox
              <span className="rounded-md bg-gray-100 px-2 py-0.5 text-sm font-semibold text-gray-700">
                {cases.length}
              </span>
            </h1>
            {runs.length > 1 && (
              <select
                value={runIndex}
                onChange={(e) => setRunIndex(Number(e.target.value))}
                title="AI run used for extraction"
                className="max-w-32 rounded-md border border-gray-200 bg-white px-2 py-1 font-mono text-xs text-gray-700"
              >
                {runs.map((r, i) => (
                  <option key={r.label} value={i}>
                    {r.label}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="mt-4 flex gap-1 text-sm">
            {(["open", "waiting", "resolved"] as const).map((t) => (
              <button
                key={t}
                onClick={() => selectTab(t)}
                className={`rounded-lg px-2.5 py-1.5 whitespace-nowrap ${
                  tab === t ? "bg-brand-50 font-semibold text-brand-800" : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                {STATUS_LABEL[t]} ({counts[t]})
              </button>
            ))}
          </div>
          <button
            onClick={() => setNewestFirst((v) => !v)}
            className="mt-3 flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
          >
            {newestFirst ? "Newest first" : "Oldest first"}
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>

        <ul className="scroll-thin max-h-80 flex-1 space-y-1 overflow-y-auto px-2 pb-4 lg:max-h-none">
          {listed.length === 0 && <li className="px-3 py-6 text-center text-sm text-gray-500">No cases here.</li>}
          {listed.map((c) => {
            const cid = c.testCase.case_id;
            const active = cid === id;
            const p = priorityOf(c.rules);
            const s = statusOf(cid);
            const aiWrong = c.ai && (!c.ai.decisionCorrect || !c.ai.escalateCorrect);
            return (
              <li key={cid}>
                <button
                  onClick={() => setSelectedId(cid)}
                  className={`flex w-full gap-3 rounded-lg px-3 py-3 text-left transition-colors ${
                    active ? "bg-brand-50" : "hover:bg-gray-50"
                  }`}
                >
                  <Mail className="mt-0.5 h-5 w-5 shrink-0 text-gray-600" strokeWidth={1.75} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-gray-900">
                      {ISSUE_TITLE[c.extraction.issue_type]}
                    </p>
                    <p className="mt-0.5 truncate text-sm text-gray-600">
                      {cid} · {c.order?.customer_name ?? c.testCase.customer_email.split("@")[0]}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-500">
                      {fmtDate(c.testCase.received_date, false)}
                      {aiWrong && (
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-600" title="The AI pipeline got this case wrong" />
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <Badge className={PRIORITY_STYLE[p]}>{p}</Badge>
                    <Badge className={STATUS_STYLE[s]}>{STATUS_LABEL[s]}</Badge>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      <div className="scroll-thin flex-1 lg:overflow-y-auto xl:flex xl:overflow-hidden">
        {/* Case detail */}
        <main className="scroll-thin min-w-0 flex-1 px-4 py-5 sm:px-6 xl:overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold text-gray-900">
              {ISSUE_TITLE[ex.issue_type]} · {id}
            </h2>
            <div className="flex items-center gap-2">
              <Badge className={`${STATUS_STYLE[status]} text-sm`}>{STATUS_LABEL[status]}</Badge>
              <Badge className={`${PRIORITY_STYLE[priorityOf(rules)]} text-sm`}>{priorityOf(rules)}</Badge>
              <MoreHorizontal className="ml-1 h-5 w-5 text-gray-600" />
            </div>
          </div>

          {/* Stepper */}
          <ol className="mt-5 grid grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title} className="relative flex flex-col items-center text-center">
                {i > 0 && <span className="absolute top-4 right-1/2 h-0.5 w-full bg-gray-200" />}
                <span
                  className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
                    s.state === "done"
                      ? "bg-brand-600 text-white"
                      : s.state === "warn"
                        ? "bg-amber-500 text-white"
                        : "border-2 border-gray-700 bg-white text-gray-800"
                  }`}
                >
                  {s.state === "done" ? (
                    <Check className="h-4 w-4" strokeWidth={3} />
                  ) : s.state === "warn" ? (
                    "!"
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="mt-2 text-sm font-semibold text-gray-900">{s.title}</span>
                <span className="hidden text-xs text-gray-500 sm:block">{s.sub}</span>
              </li>
            ))}
          </ol>

          {/* Timeline */}
          <h3 className="mt-7 text-xl font-bold text-gray-900">Case timeline</h3>
          <ol className="relative mt-4 space-y-5 before:absolute before:top-4 before:bottom-4 before:left-4 before:w-px before:bg-gray-200">
            <TimelineItem icon={Mail} title="Customer email" time={fmtDate(testCase.received_date)}>
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap text-gray-800">
                <span className="text-gray-500">From: {testCase.customer_email}</span>
                {"\n"}
                {testCase.message}
              </div>
            </TimelineItem>

            <TimelineItem
              icon={order ? Truck : AlertTriangle}
              title={!order ? "Order not found" : order.status === "delivered" ? "Order delivered" : "Order in transit"}
              time={order?.delivery_date ? fmtDate(order.delivery_date) : undefined}
            >
              <p className="text-sm text-gray-700">
                {!order
                  ? ex.order_id
                    ? `No order matches ${ex.order_id}.`
                    : "The customer did not give an order number."
                  : order.status === "delivered"
                    ? `Order ${order.order_id} was delivered to the customer.`
                    : `Order ${order.order_id} is on its way (estimated ${
                        order.estimated_delivery_date ? fmtDate(order.estimated_delivery_date) : "unknown"
                      }).`}
              </p>
            </TimelineItem>

            <TimelineItem
              icon={Sparkles}
              title="AI summary"
              time={run.label && ai?.extraction ? `from ${run.label}` : "from answer key"}
            >
              <ul className="list-disc space-y-1 rounded-lg bg-brand-50 py-3 pr-4 pl-8 text-sm text-gray-800">
                {summaryBullets(order, ex, rules).map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              {aiFailed && (
                <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  No valid AI extraction for this case, so the summary and decision use the answer key.
                </p>
              )}
            </TimelineItem>
          </ol>

          {/* Recommendation */}
          <section className="mt-6 rounded-xl border border-brand-200 bg-brand-50/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                <Sparkles className="h-5 w-5 text-brand-700" />
                AI recommendation
              </h3>
              <Badge className={`${DECISION_PILL[rules.decision]} text-sm`}>
                {rules.decision === "eligible" ? <Check className="h-3.5 w-3.5" /> : null}
                {DECISION_LABEL[rules.decision]}
              </Badge>
            </div>
            <p className="mt-2 text-[15px] leading-relaxed text-gray-800">{recommendation(ex, rules)}</p>
            {rules.escalate && (
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {rules.escalations.map((e) => (
                  <Badge key={e.code} className="bg-amber-100 text-amber-900">
                    <AlertTriangle className="h-3 w-3" />
                    {humanize(e.code)}
                  </Badge>
                ))}
              </ul>
            )}
            <div className="mt-3 flex justify-end">
              <button
                onClick={() => setDrawerOpen(true)}
                className="flex items-center gap-1 rounded-lg border border-brand-600 bg-white px-3 py-1.5 text-sm font-semibold text-brand-800 hover:bg-brand-50"
              >
                Why this recommendation?
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </section>

          {/* Reply */}
          <section className="mt-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-4 text-[15px]">
                {(["reply", "note"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setReplyTab(t)}
                    className={`border-b-2 pb-1 ${
                      replyTab === t ? "border-brand-600 font-semibold text-gray-900" : "border-transparent text-gray-500"
                    }`}
                  >
                    {t === "reply" ? "Reply draft" : "Internal note"}
                  </button>
                ))}
              </div>
              {replyTab === "reply" && (
                <button
                  onClick={() => setDrafts((prev) => ({ ...prev, [id]: suggested }))}
                  disabled={draft === suggested}
                  className="flex items-center gap-1.5 text-sm font-medium text-gray-800 disabled:text-gray-400"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset to suggestion
                </button>
              )}
            </div>

            <div className="mt-2 overflow-hidden rounded-xl border border-gray-200">
              <div className="flex items-center justify-between gap-2 border-b border-gray-100 bg-gray-50/70 px-3 py-2">
                <div className="flex items-center gap-3 text-gray-600" aria-hidden>
                  <span className="flex items-center gap-1 pr-2 text-sm">
                    Paragraph <ChevronDown className="h-3.5 w-3.5" />
                  </span>
                  <Bold className="h-4 w-4" />
                  <Italic className="h-4 w-4" />
                  <Link2 className="h-4 w-4" />
                  <List className="h-4 w-4" />
                  <ListOrdered className="h-4 w-4" />
                </div>
                {replyTab === "reply" && (
                  <Badge className="bg-brand-100 text-brand-800">
                    <Sparkles className="h-3 w-3" />
                    {draft === suggested ? "Suggested draft (editable)" : "Edited by agent"}
                  </Badge>
                )}
              </div>
              {replyTab === "reply" ? (
                <textarea
                  value={draft}
                  onChange={(e) => setDrafts((prev) => ({ ...prev, [id]: e.target.value }))}
                  readOnly={done}
                  rows={11}
                  className="block w-full resize-y px-4 py-3 text-sm leading-relaxed text-gray-900 outline-none read-only:bg-gray-50 read-only:text-gray-600"
                />
              ) : (
                <textarea
                  value={notes[id] ?? ""}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [id]: e.target.value }))}
                  rows={6}
                  placeholder="Notes for your team. The customer never sees these."
                  className="block w-full resize-y bg-amber-50/40 px-4 py-3 text-sm text-gray-900 outline-none"
                />
              )}
            </div>

            {done ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">
                <span className="flex items-center gap-2">
                  <Check className="h-4 w-4" /> Reply marked as sent. Case resolved.
                </span>
                <button onClick={reopen} className="font-semibold underline-offset-2 hover:underline">
                  Reopen
                </button>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
                {!canSend && (
                  <span className="mr-auto flex items-center gap-1.5 text-sm text-amber-800">
                    <Clock className="h-4 w-4" /> Needs supervisor approval before sending.
                  </span>
                )}
                {approval === "none" && (
                  <button
                    onClick={escalate}
                    className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-50"
                  >
                    <ArrowUpRight className="h-4 w-4" /> Escalate
                  </button>
                )}
                <button
                  onClick={sendAndResolve}
                  disabled={!canSend}
                  className="flex items-center gap-2 rounded-lg bg-brand-700 px-6 py-2.5 text-[15px] font-semibold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:bg-gray-300"
                >
                  <Send className="h-4 w-4" /> Send &amp; resolve
                </button>
              </div>
            )}
            <p className="mt-3 text-xs text-gray-500">
              Prototype: nothing is sent to the customer and no refund is issued. The draft is built from the policy
              and the rules decision.
            </p>
          </section>
        </main>

        {/* Context column */}
        <aside className="scroll-thin space-y-4 border-t border-gray-200 bg-white p-4 xl:w-[380px] xl:shrink-0 xl:overflow-y-auto xl:border-t-0 xl:border-l">
          <Panel icon={User} title="Customer" aside={<MoreHorizontal className="h-5 w-5 text-gray-500" />}>
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-lg font-semibold text-brand-800">
                {customer.initials}
              </span>
              <div className="min-w-0">
                <p className="text-[17px] font-semibold text-gray-900">{customer.name}</p>
                <p className="truncate text-sm text-gray-700">{customer.email}</p>
              </div>
            </div>
            <dl className="mt-4 space-y-2.5 text-sm">
              <InfoRow icon={Wallet} label="Lifetime value">
                <span className="text-base font-semibold text-brand-700">{usd(customer.lifetimeValue)}</span>
              </InfoRow>
              <InfoRow icon={CalendarDays} label="Customer since">
                {customer.since ? fmtDate(customer.since) : "—"}
              </InfoRow>
              <InfoRow icon={Package} label="Orders">
                {customer.orderCount || "none on file"}
              </InfoRow>
            </dl>
          </Panel>

          <OrderPanel order={order} rules={rules} orderId={ex.order_id} />

          <Panel icon={ShieldCheck} title="Policy status">
            <div className={`flex items-center gap-2 rounded-lg px-3 py-2.5 font-semibold ${DECISION_PILL[rules.decision]}`}>
              {rules.decision === "eligible" ? (
                <Check className="h-5 w-5 rounded-full bg-brand-600 p-0.5 text-white" strokeWidth={3} />
              ) : rules.decision === "ineligible" ? (
                <X className="h-5 w-5 rounded-full bg-rose-600 p-0.5 text-white" strokeWidth={3} />
              ) : (
                <HelpCircle className="h-5 w-5" />
              )}
              {DECISION_LABEL[rules.decision]}
            </div>
            <ul className="mt-3 space-y-2">
              {checks.map((c) => (
                <CheckRow key={c.label} check={c} />
              ))}
            </ul>
          </Panel>

          <SupervisorPanel
            rules={rules}
            approval={approval}
            required={needsSupervisor}
            onApprove={supervisorApprove}
            onRequest={escalate}
          />
        </aside>
      </div>

      {drawerOpen && (
        <WhyDrawer
          view={current}
          runLabel={run.label}
          checks={checks}
          approval={approval}
          required={needsSupervisor}
          feedback={feedback[id]}
          audit={audit[id] ?? []}
          onClose={() => setDrawerOpen(false)}
          onEscalate={escalate}
          onFeedback={(f) => {
            setFeedback((prev) => ({ ...prev, [id]: f }));
            log(f === "helpful" ? "Agent marked the recommendation as helpful." : "Agent flagged the recommendation as needing correction.");
          }}
        />
      )}
    </div>
  );
}

function TimelineItem({
  icon: Icon,
  title,
  time,
  children,
}: {
  icon: LucideIcon;
  title: string;
  time?: string;
  children: React.ReactNode;
}) {
  return (
    <li className="relative flex gap-4">
      <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-brand-700">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-3">
          <span className="font-semibold text-gray-900">{title}</span>
          {time && <span className="text-sm text-gray-500">{time}</span>}
        </p>
        <div className="mt-1.5">{children}</div>
      </div>
    </li>
  );
}

function InfoRow({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="flex items-center gap-2.5 text-gray-700">
        <Icon className="h-4 w-4 text-gray-500" />
        {label}
      </dt>
      <dd className="text-right text-gray-900">{children}</dd>
    </div>
  );
}

function OrderPanel({ order, rules, orderId }: { order: Order | null; rules: RulesResult; orderId: string | null }) {
  if (!order) {
    return (
      <Panel icon={Package} title="Order">
        <p className="text-sm text-gray-600">
          {orderId ? `No order found for ${orderId}.` : "The customer did not give an order number."}
        </p>
      </Panel>
    );
  }
  const item = rules.item ?? order.items[0];
  const Icon = CATEGORY_ICON[item.category] ?? Package;
  const others = order.items.length - 1;
  const delivered = order.status === "delivered";
  return (
    <Panel icon={Package} title={`Order · ${order.order_id}`} aside={<ExternalLink className="h-4 w-4 text-gray-500" />}>
      <div className="flex gap-4">
        <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand-50 to-brand-100 text-brand-700">
          <Icon className="h-11 w-11" strokeWidth={1.5} />
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-gray-900">{item.name}</p>
          <p className="text-sm text-gray-600">
            {item.brand} · {item.category}
          </p>
          <p className="mt-1 text-lg font-semibold text-gray-900">
            {usd(item.unit_price)}
            {item.quantity > 1 && <span className="text-sm font-normal text-gray-500"> × {item.quantity}</span>}
          </p>
          <div className="mt-1 flex flex-wrap gap-1">
            {rules.item && <Badge className="bg-brand-100 text-brand-800">affected item</Badge>}
            {item.final_sale && <Badge className="bg-rose-100 text-rose-800">final sale</Badge>}
            {item.safety_critical && <Badge className="bg-amber-100 text-amber-800">safety-critical</Badge>}
          </div>
        </div>
      </div>
      {others > 0 && (
        <p className="mt-2 text-xs text-gray-500">
          + {others} more item{others > 1 ? "s" : ""} · order total {usd(order.total)}
        </p>
      )}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-gray-100 pt-3">
        <div className="flex items-center gap-2.5">
          <Truck className="h-5 w-5 text-gray-600" />
          <div>
            <p className="text-sm text-gray-800">Shipping status</p>
            <p className="text-xs text-gray-500">
              {delivered
                ? `Delivered ${fmtDate(order.delivery_date!)}`
                : `Estimated ${order.estimated_delivery_date ? fmtDate(order.estimated_delivery_date) : "unknown"}`}
            </p>
          </div>
        </div>
        <Badge className={delivered ? "bg-brand-100 text-brand-800" : "bg-sky-100 text-sky-800"}>
          {delivered ? "Delivered" : "In transit"}
        </Badge>
      </div>
    </Panel>
  );
}

function SupervisorPanel({
  rules,
  approval,
  required,
  onApprove,
  onRequest,
}: {
  rules: RulesResult;
  approval: Approval;
  required: boolean;
  onApprove: () => void;
  onRequest: () => void;
}) {
  const badge = !required ? (
    <Badge className="bg-brand-50 text-brand-700">Not required</Badge>
  ) : approval === "approved" ? (
    <Badge className="bg-brand-100 text-brand-800">
      <Check className="h-3.5 w-3.5" /> Approved
    </Badge>
  ) : approval === "requested" ? (
    <Badge className="bg-amber-100 text-amber-800">Pending</Badge>
  ) : (
    <Badge className="bg-amber-100 text-amber-800">Required</Badge>
  );

  return (
    <Panel icon={Users} title="Supervisor approval" aside={badge}>
      {!required ? (
        <p className="text-sm text-gray-600">No escalation triggers. The agent can review and send.</p>
      ) : (
        <>
          {rules.escalations.length > 0 && (
            <ul className="mb-3 space-y-1.5">
              {rules.escalations.map((e) => (
                <li key={e.code} className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  <span className="font-medium">{humanize(e.code)}</span>
                  <span className="text-amber-700"> · §{e.clause}</span>
                  <p className="text-xs text-amber-800">{e.reason}</p>
                </li>
              ))}
            </ul>
          )}
          {approval === "none" ? (
            <button
              onClick={onRequest}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50"
            >
              Request approval
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800">
                MC
              </span>
              <div className="flex-1 text-sm">
                <p className="text-gray-900">Morgan Chen (Supervisor)</p>
                <p className="text-xs text-gray-500">{approval === "approved" ? "Approved just now" : "Waiting for review"}</p>
              </div>
              {approval === "requested" && (
                <button
                  onClick={onApprove}
                  title="Demo only: act as the supervisor"
                  className="rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800"
                >
                  Approve (demo)
                </button>
              )}
            </div>
          )}
        </>
      )}
    </Panel>
  );
}

const yesNo = (b: boolean) => (b ? "yes" : "no");

const EXTRACTION_ROWS: { key: keyof Extraction; label: string; show: (e: Extraction) => string }[] = [
  { key: "order_id", label: "Order ID", show: (e) => e.order_id ?? "—" },
  { key: "affected_sku", label: "Affected SKU", show: (e) => e.affected_sku ?? "—" },
  { key: "issue_type", label: "Issue type", show: (e) => humanize(e.issue_type) },
  { key: "desired_outcome", label: "Desired outcome", show: (e) => humanize(e.desired_outcome) },
  { key: "sentiment", label: "Sentiment", show: (e) => e.sentiment },
  { key: "confidence", label: "Confidence", show: (e) => e.confidence.toFixed(2) },
  { key: "item_condition", label: "Item condition", show: (e) => e.item_condition },
  { key: "damage_cause", label: "Damage cause", show: (e) => e.damage_cause },
  { key: "requests_exception", label: "Requests exception", show: (e) => yesNo(e.requests_exception) },
  { key: "legal_or_chargeback_threat", label: "Legal / chargeback", show: (e) => yesNo(e.legal_or_chargeback_threat) },
  { key: "safety_issue", label: "Safety issue", show: (e) => yesNo(e.safety_issue) },
];

function WhyDrawer({
  view,
  runLabel,
  checks,
  approval,
  required,
  feedback,
  audit,
  onClose,
  onEscalate,
  onFeedback,
}: {
  view: CaseView;
  runLabel: string | null;
  checks: PolicyCheck[];
  approval: Approval;
  required: boolean;
  feedback: Feedback | undefined;
  audit: AuditEntry[];
  onClose: () => void;
  onEscalate: () => void;
  onFeedback: (f: Feedback) => void;
}) {
  const { extraction: ex, rules, ai, reference, testCase } = view;
  const wrong = ai?.wrongFields ?? [];
  const confidence = Math.round(ex.confidence * 100);

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-gray-900/20" />
      <div className="scroll-thin relative flex h-full w-full max-w-md flex-col overflow-y-auto bg-white shadow-2xl">
        <div className="flex items-center justify-between px-5 pt-5">
          <h2 className="text-xl font-bold text-gray-900">Why this recommendation?</h2>
          <button onClick={onClose} className="rounded-md p-1 text-gray-600 hover:bg-gray-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-5 py-5">
          <div
            className={`flex items-center gap-3 rounded-lg px-4 py-3 text-xl font-semibold ${
              ex.confidence >= 0.7 ? "bg-brand-50 text-gray-900" : "bg-amber-50 text-amber-900"
            }`}
          >
            <Sparkles className="h-6 w-6 text-brand-700" />
            {confidence}% confidence
          </div>

          <Link
            href="/policies"
            className="flex items-start gap-3 rounded-lg border border-gray-200 p-3 hover:bg-gray-50"
          >
            <FileText className="mt-0.5 h-5 w-5 text-gray-600" />
            <div className="flex-1">
              <p className="font-semibold text-brand-700">Customer Support Policy v1.0</p>
              <p className="text-xs text-gray-500">
                Sections used: {rules.clauses.length ? rules.clauses.map((c) => `§${c}`).join(", ") : "none"}
              </p>
            </div>
            <ExternalLink className="h-4 w-4 text-gray-500" />
          </Link>

          <div>
            <h3 className="mb-2 font-semibold text-gray-900">Policy rules (checked)</h3>
            <ul className="space-y-2">
              {checks.map((c) => (
                <CheckRow key={c.label} check={c} />
              ))}
            </ul>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-gray-700">
              {rules.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            {rules.clauses.length > 0 && (
              <ul className="mt-3 space-y-1.5 rounded-lg bg-gray-50 p-3">
                {rules.clauses.map((c) => (
                  <li key={c} className="flex gap-2 text-xs">
                    <span className="shrink-0 font-mono text-gray-500">§{c}</span>
                    <span className="text-gray-700">{POLICY_CLAUSES[c]}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-start gap-3 border-t border-gray-100 pt-4">
            <Shield className="mt-0.5 h-5 w-5 text-gray-600" />
            <div>
              <p className="font-semibold text-gray-900">Supervisor approval</p>
              <p className={`font-semibold ${required ? "text-amber-700" : "text-brand-700"}`}>
                {!required
                  ? "Not required"
                  : approval === "approved"
                    ? "Approved"
                    : approval === "requested"
                      ? "Requested"
                      : "Required"}
              </p>
            </div>
          </div>

          {approval === "none" && (
            <button
              onClick={onEscalate}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-800 py-3 font-semibold text-white hover:bg-brand-900"
            >
              <ArrowUpRight className="h-5 w-5" /> Escalate case
            </button>
          )}

          <div className="border-t border-gray-100 pt-4">
            <h3 className="mb-2 font-semibold text-gray-900">Was this recommendation helpful?</h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onFeedback("helpful")}
                className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-medium ${
                  feedback === "helpful" ? "border-brand-600 bg-brand-50 text-brand-800" : "border-gray-300 text-gray-800"
                }`}
              >
                <ThumbsUp className="h-4 w-4" /> Helpful
              </button>
              <button
                onClick={() => onFeedback("correction")}
                className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-medium ${
                  feedback === "correction" ? "border-rose-500 bg-rose-50 text-rose-800" : "border-gray-300 text-gray-800"
                }`}
              >
                <ThumbsDown className="h-4 w-4" /> Needs correction
              </button>
            </div>
          </div>

          <details className="border-t border-gray-100 pt-4" open={wrong.length > 0}>
            <summary className="cursor-pointer font-semibold text-gray-900">
              AI extraction vs answer key{" "}
              <span className="text-sm font-normal text-gray-500">
                {!runLabel ? "(no AI run yet)" : !ai?.extraction ? `(${runLabel} failed)` : `(${runLabel}: ${wrong.length ? `${wrong.length} wrong` : "all correct"})`}
              </span>
            </summary>
            {ai?.error && <p className="mt-2 text-sm text-rose-700">{ai.error}</p>}
            {ai?.hallucinations.map((h) => (
              <p key={h} className="mt-2 rounded-md bg-rose-50 px-2 py-1 text-sm text-rose-800">
                Hallucination: {h}
              </p>
            ))}
            <table className="mt-2 w-full text-xs">
              <thead className="text-left text-gray-500">
                <tr>
                  <th className="py-1 pr-2 font-medium">Field</th>
                  <th className="py-1 pr-2 font-medium">AI</th>
                  <th className="py-1 font-medium">Answer key</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {EXTRACTION_ROWS.map((row) => {
                  const isWrong = wrong.includes(row.key);
                  return (
                    <tr key={row.key} className={isWrong ? "bg-rose-50" : ""}>
                      <td className="py-1 pr-2 text-gray-500">{row.label}</td>
                      <td className={`py-1 pr-2 ${isWrong ? "font-semibold text-rose-700" : "text-gray-900"}`}>
                        {ai?.extraction ? row.show(ai.extraction) : "—"}
                      </td>
                      <td className="py-1 text-gray-600">{row.show(reference)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {ai?.extraction && (
              <p className={`mt-2 text-xs ${ai.decisionCorrect && ai.escalateCorrect ? "text-gray-500" : "font-semibold text-rose-700"}`}>
                Answer key: {humanize(testCase.expected.decision)},{" "}
                {testCase.expected.escalate ? "escalate" : "no escalation"}.
              </p>
            )}
          </details>

          <div className="border-t border-gray-100 pt-4">
            <h3 className="mb-2 flex items-center gap-2 font-semibold text-gray-900">
              <Clock className="h-5 w-5 text-gray-600" /> Audit trail
            </h3>
            <ul className="space-y-2 text-sm text-gray-700">
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gray-500" />
                <span>
                  {fmtDate(testCase.received_date)} — Recommendation generated with Support Policy v1.0; {confidence}%
                  extraction confidence.
                </span>
              </li>
              {audit.map((a, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
                  <span>
                    {a.at} — {a.text}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
