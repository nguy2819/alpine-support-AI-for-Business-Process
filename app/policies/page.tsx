import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Policies – Alpine Outdoor Support Copilot",
};

/** Renders **bold** and `code` spans in a line of the policy. */
function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) =>
    part.startsWith("**") ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : part.startsWith("`") ? (
      <code key={i} className="rounded bg-gray-100 px-1 font-mono text-xs">
        {part.slice(1, -1)}
      </code>
    ) : (
      part
    ),
  );
}

/** A small renderer for data/policy.md: headings, bullet lists, paragraphs, rules. */
function renderPolicy(md: string) {
  const blocks = md.split(/\n\s*\n/);
  return blocks.map((block, i) => {
    const lines = block.split("\n");
    const first = lines[0];
    if (first.startsWith("# ")) return <h1 key={i} className="text-2xl font-bold text-gray-900">{first.slice(2)}</h1>;
    if (first.startsWith("## "))
      return <h2 key={i} className="mt-4 text-lg font-semibold text-brand-800">{first.slice(3)}</h2>;
    if (first.trim() === "---") return <hr key={i} className="border-gray-200" />;
    const bullets = lines.filter((l) => l.trim().startsWith("- "));
    const head = lines.filter((l) => !l.trim().startsWith("- ") && !l.startsWith("  "));
    return (
      <div key={i} className="text-sm leading-relaxed text-gray-800">
        {head.length > 0 && <p>{inline(head.join(" "))}</p>}
        {bullets.length > 0 && (
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {lines
              .reduce<string[]>((acc, l) => {
                if (l.trim().startsWith("- ")) acc.push(l.trim().slice(2));
                else if (l.startsWith("  ") && acc.length) acc[acc.length - 1] += ` ${l.trim()}`;
                return acc;
              }, [])
              .map((b) => (
                <li key={b}>{inline(b)}</li>
              ))}
          </ul>
        )}
      </div>
    );
  });
}

export default function PoliciesPage() {
  const md = fs.readFileSync(path.join(process.cwd(), "data", "policy.md"), "utf-8");
  return (
    <main className="mx-auto w-full max-w-3xl space-y-3 px-4 py-6 sm:px-6">{renderPolicy(md)}</main>
  );
}
