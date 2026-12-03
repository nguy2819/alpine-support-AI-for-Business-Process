// Display helpers for the case workspace. Everything here is derived from the
// extraction, the order, and the deterministic rules result: no LLM involved.

import { orders } from "./data";
import {
  DAMAGE_REPORT_DAYS,
  MISSING_OR_WRONG_REPORT_DAYS,
  RETURN_WINDOW_DAYS,
} from "./policy";
import { addMonths, type RulesResult } from "./rules";
import type { Extraction, IssueType, Order } from "./types";

export type Priority = "High" | "Medium" | "Low";

export const ISSUE_TITLE: Record<IssueType, string> = {
  return: "Return request",
  warranty: "Warranty claim",
  damaged_item: "Damaged item",
  missing_item: "Missing item",
  wrong_item: "Wrong item received",
  other: "General question",
};

export const humanize = (s: string) => s.replace(/_/g, " ");
export const usd = (n: number) => `$${n.toFixed(2)}`;

/** Formats YYYY-MM-DD in UTC so server and browser render the same text. */
export function fmtDate(iso: string, withYear = true): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

export function priorityOf(rules: RulesResult): Priority {
  if (rules.escalate) return "High";
  if (rules.decision === "needs_info") return "Low";
  return "Medium";
}

const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

export interface CustomerProfile {
  name: string;
  email: string;
  initials: string;
  orderCount: number;
  lifetimeValue: number;
  since: string | null;
}

export function customerProfile(email: string, order: Order | null): CustomerProfile {
  const own = orders.filter((o) => o.customer_email.toLowerCase() === email.toLowerCase());
  const name =
    order?.customer_name ?? own[0]?.customer_name ?? titleCase(email.split("@")[0].replace(/[._-]+/g, " "));
  const since = own.map((o) => o.order_date).sort()[0] ?? null;
  return {
    name,
    email,
    initials: name
      .split(/\s+/)
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase(),
    orderCount: own.length,
    lifetimeValue: own.reduce((sum, o) => sum + o.total, 0),
    since,
  };
}

export interface Check {
  label: string;
  /** true = passes, false = fails, null = cannot tell from the message. */
  ok: boolean | null;
}

export function policyChecks(order: Order | null, ex: Extraction, rules: RulesResult, receivedDate: string): Check[] {
  if (!order) return [{ label: ex.order_id ? `Order ${ex.order_id} not found` : "No order number given", ok: false }];
  if (ex.issue_type === "other") return [{ label: "Issue type unclear", ok: null }];
  const item = rules.item;
  if (!item) return [{ label: "Affected item not identified", ok: false }];

  const days = rules.daysSinceDelivery;
  const delivered: Check = {
    label:
      order.status === "delivered"
        ? `Order delivered ${fmtDate(order.delivery_date!)}`
        : `Not delivered yet (est. ${order.estimated_delivery_date ? fmtDate(order.estimated_delivery_date) : "unknown"})`,
    ok: order.status === "delivered",
  };
  const within = (limit: number, what: string): Check =>
    days === null
      ? { label: `The ${what} starts at delivery`, ok: false }
      : days <= limit
        ? { label: `Within ${limit}-day ${what} (${limit - days} days remaining)`, ok: true }
        : { label: `Outside ${limit}-day ${what} (day ${days})`, ok: false };

  switch (ex.issue_type) {
    case "return": {
      const checks: Check[] = [delivered, within(RETURN_WINDOW_DAYS, "return window")];
      checks.push(
        ex.item_condition === "used"
          ? { label: "Item has been used", ok: false }
          : ex.item_condition === "unknown"
            ? { label: "Item condition not confirmed", ok: null }
            : { label: "Item in returnable condition", ok: !(item.consumable && ex.item_condition === "opened") },
      );
      checks.push(item.final_sale ? { label: "Final sale item", ok: false } : { label: "Not a final sale item", ok: true });
      return checks;
    }
    case "warranty": {
      if (item.warranty_months === 0) return [{ label: `${item.name} has no warranty`, ok: false }];
      const checks: Check[] = [delivered];
      if (order.delivery_date) {
        const expires = addMonths(order.delivery_date, item.warranty_months);
        checks.push({
          label: `${item.warranty_months}-month warranty ${receivedDate > expires ? "expired" : "valid until"} ${fmtDate(expires)}`,
          ok: receivedDate <= expires,
        });
      }
      const cause = ex.damage_cause;
      checks.push(
        cause === "defect" || cause === "shipping"
          ? { label: "Reported as a manufacturing defect", ok: true }
          : cause === "unknown"
            ? { label: "Cause of damage not confirmed", ok: null }
            : { label: `Damage caused by ${cause} (not covered)`, ok: false },
      );
      return checks;
    }
    case "damaged_item":
      return [delivered, within(DAMAGE_REPORT_DAYS, "damage report window")];
    case "missing_item":
    case "wrong_item":
      return [delivered, within(MISSING_OR_WRONG_REPORT_DAYS, "report window")];
  }
}

export function summaryBullets(order: Order | null, ex: Extraction, rules: RulesResult): string[] {
  const out: string[] = [];
  const what = ISSUE_TITLE[ex.issue_type].toLowerCase();
  out.push(
    ex.order_id
      ? `Customer reports a ${what} for order ${ex.order_id}${order ? "" : " (order not found)"}.`
      : `Customer reports a ${what} but gave no order number.`,
  );
  if (rules.item) out.push(`Item: ${rules.item.name} (${usd(rules.item.unit_price)}).`);
  if (order?.delivery_date && rules.daysSinceDelivery !== null) {
    out.push(`Delivered ${fmtDate(order.delivery_date)}; message received on day ${rules.daysSinceDelivery}.`);
  } else if (order) {
    out.push("Order is still in transit.");
  }
  const facts = [
    ex.desired_outcome !== "unspecified" && `wants a ${humanize(ex.desired_outcome)}`,
    ex.item_condition !== "unknown" && `item ${ex.item_condition}`,
    ex.sentiment !== "neutral" && `tone ${ex.sentiment}`,
  ].filter(Boolean);
  if (facts.length) out.push(`${facts.join("; ")}.`.replace(/^./, (c) => c.toUpperCase()));
  return out;
}

export function recommendation(ex: Extraction, rules: RulesResult): string {
  const supervisor = rules.escalate ? " Supervisor review is required before anything is sent." : "";
  switch (rules.decision) {
    case "eligible": {
      const action: Record<IssueType, string> = {
        return: "Approve the return and send a prepaid return label.",
        warranty: "Accept the warranty claim and ask for photos of the defect to arrange repair or replacement.",
        damaged_item: "Accept the damage claim, ask for photos, and offer a replacement or refund.",
        missing_item: "Send the missing item or refund it.",
        wrong_item: "Send the correct item with a free return label for the wrong one.",
        other: "Ask the customer for more detail.",
      };
      return `${action[ex.issue_type]} ${rules.reasons[0]}${supervisor}`;
    }
    case "ineligible":
      return `Decline politely and explain the policy. ${rules.reasons[0]}${supervisor}`;
    case "needs_info":
      return `Ask the customer for more information. ${rules.reasons[0]}${supervisor}`;
  }
}

/** A reply built from the policy and the rules decision. Placeholder until the LLM draft step exists. */
export function draftReply(
  firstName: string,
  order: Order | null,
  ex: Extraction,
  rules: RulesResult,
): string {
  const item = rules.item?.name ?? "your item";
  const ref = order ? ` (order ${order.order_id})` : "";
  let body: string;

  if (rules.decision === "needs_info") {
    body = !order
      ? "To look into this, could you send us your order number? You can find it in your order confirmation email."
      : ex.issue_type === "other"
        ? "Could you tell us a bit more about what went wrong, and what you would like us to do? A photo helps if something is damaged."
        : "Could you confirm which item on the order you mean? Then we can check the options for you.";
  } else if (rules.decision === "ineligible") {
    body = `I've checked your request for the ${item}${ref} against our policy, and unfortunately we can't approve it: ${rules.reasons[0].replace(/^./, (c) => c.toLowerCase())}`;
    if (ex.issue_type === "damaged_item" && rules.clauses.includes("3.2")) {
      body += "\n\nIf the problem is a manufacturing defect, it may still be covered by the warranty. Reply with photos and we'll take a look.";
    }
  } else if (rules.escalate) {
    body = `Your request for the ${item}${ref} looks eligible under our policy. Because it needs a supervisor's sign-off, a supervisor will review it and we'll follow up with the next steps.`;
  } else {
    const eligible: Record<IssueType, string> = {
      return: `I've approved the return for your ${item}${ref}. We'll email a return label with the next steps. Once we receive the item, the refund goes to your original payment method within 5–10 business days. Return shipping of $8.95 is deducted from the refund.`,
      warranty: `Sorry about the trouble with your ${item}${ref}. It's covered by our warranty. Please reply with a few photos of the defect, and we'll arrange a repair or replacement.`,
      damaged_item: `Sorry your ${item}${ref} arrived damaged. Please reply with photos of the damage and the packaging, and we'll send a replacement or a refund. Return shipping is free.`,
      missing_item: `Sorry the ${item} was missing from your order${ref}. We'll send it to you or refund it, whichever you prefer.`,
      wrong_item: `Sorry we sent the wrong item${ref}. We'll ship the correct ${item} and email a free return label for the one you received.`,
      other: "",
    };
    body = eligible[ex.issue_type];
  }

  return `Hi ${firstName},\n\nThanks for reaching out.\n\n${body}\n\nLet me know if you have any questions — happy to help!\n\nBest regards,\nAlpine Support`;
}
