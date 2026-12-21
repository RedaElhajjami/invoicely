"use client";

import { useMemo, useState } from "react";

import { useT } from "@/lib/i18n/provider";
import { diffLines } from "@/lib/tools/diff";

import { CodeArea, Verdict } from "./shared";

const BEFORE = "NEXT_PUBLIC_API_URL=http://localhost:8000\nSUPABASE_URL=https://abc.supabase.co\nDEBUG=true";
const AFTER = "NEXT_PUBLIC_API_URL=https://api.devnest.dev\nSUPABASE_URL=https://abc.supabase.co\nSENTRY_DSN=https://sentry.io/1";

const TONE = {
  same: "",
  added: "bg-paid-wash text-paid",
  removed: "bg-overdue-wash text-overdue",
};
const SIGN = { same: " ", added: "+", removed: "-" };

export function DiffTool() {
  const t = useT();
  const [before, setBefore] = useState(BEFORE);
  const [after, setAfter] = useState(AFTER);

  const result = useMemo(() => {
    try {
      return { ok: true as const, lines: diffLines(before, after) };
    } catch {
      return { ok: false as const };
    }
  }, [before, after]);

  const added = result.ok ? result.lines.filter((l) => l.kind === "added").length : 0;
  const removed = result.ok ? result.lines.filter((l) => l.kind === "removed").length : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <CodeArea label={t.tools.diff.before} value={before} onChange={(e) => setBefore(e.target.value)} rows={8} />
        <CodeArea label={t.tools.diff.after} value={after} onChange={(e) => setAfter(e.target.value)} rows={8} />
      </div>
      {!result.ok ? (
        <Verdict ok={false}>{t.tools.diff.tooLong}</Verdict>
      ) : added + removed === 0 ? (
        <Verdict ok>{t.tools.diff.same}</Verdict>
      ) : (
        <>
          <p className="text-sm font-semibold">{t.tools.diff.summary(added, removed)}</p>
          <div className="overflow-auto rounded-md border border-rule bg-sheet font-mono text-[0.8125rem] leading-relaxed">
            <table className="w-full border-collapse">
              <tbody>
                {result.lines.map((line, i) => (
                  <tr key={i} className={TONE[line.kind]}>
                    <td className="w-10 px-2 text-right text-pencil/70 select-none">{line.left ?? ""}</td>
                    <td className="w-10 px-2 text-right text-pencil/70 select-none">{line.right ?? ""}</td>
                    <td className="w-5 px-1 text-center select-none" aria-hidden="true">
                      {SIGN[line.kind]}
                    </td>
                    <td className="px-2 whitespace-pre-wrap break-all">
                      <span className="sr-only">{line.kind === "same" ? "" : line.kind === "added" ? "+ " : "- "}</span>
                      {line.text || " "}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
