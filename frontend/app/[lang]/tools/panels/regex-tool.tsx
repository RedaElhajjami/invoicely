"use client";

import { Fragment, useMemo, useState } from "react";

import { useT } from "@/lib/i18n/provider";

import { CodeArea, Verdict } from "./shared";

const FLAGS = ["g", "i", "m", "s"] as const;
const MAX_MATCHES = 500;

export function RegexTool() {
  const t = useT();
  const [pattern, setPattern] = useState("[\\w.+-]+@([\\w-]+\\.)+\\w+");
  const [flags, setFlags] = useState("g");
  const [text, setText] = useState(t.tools.regex.sample);

  const result = useMemo(() => {
    if (!pattern) return null;
    try {
      const regex = new RegExp(pattern, flags.includes("g") ? flags : `${flags}g`);
      const matches: RegExpExecArray[] = [];
      for (const match of text.matchAll(regex)) {
        matches.push(match);
        if (!flags.includes("g") || matches.length >= MAX_MATCHES) break;
      }
      return { ok: true as const, matches };
    } catch (error) {
      return { ok: false as const, message: error instanceof Error ? error.message : String(error) };
    }
  }, [pattern, flags, text]);

  // Le texte avec les correspondances surlignées
  const highlighted = useMemo(() => {
    if (!result?.ok) return text;
    const pieces: React.ReactNode[] = [];
    let last = 0;
    result.matches.forEach((m, i) => {
      const start = m.index ?? 0;
      if (m[0] === "") return; // une correspondance vide ne se voit pas
      pieces.push(<Fragment key={`t${i}`}>{text.slice(last, start)}</Fragment>);
      pieces.push(
        <mark key={`m${i}`} className="rounded-sm bg-highlighter px-px text-graphite">
          {m[0]}
        </mark>,
      );
      last = start + m[0].length;
    });
    pieces.push(<Fragment key="end">{text.slice(last)}</Fragment>);
    return pieces;
  }, [result, text]);

  function toggleFlag(flag: string) {
    setFlags((current) => (current.includes(flag) ? current.replace(flag, "") : current + flag));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="field min-w-64 flex-1">
          {t.tools.regex.pattern}
          <span className="flex items-center rounded-md border border-rule bg-sheet font-mono text-sm focus-within:border-ink">
            <span aria-hidden="true" className="pl-3 text-pencil">/</span>
            <input
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              spellCheck={false}
              className="min-h-10 w-full bg-transparent px-1 outline-none"
            />
            <span aria-hidden="true" className="pr-3 text-pencil">/{flags}</span>
          </span>
        </label>
        <fieldset className="flex flex-wrap gap-1.5">
          <legend className="sr-only">{t.tools.regex.flags}</legend>
          {FLAGS.map((flag) => (
            <label
              key={flag}
              title={t.tools.regex.flagNames[flag]}
              className={`flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-2 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink ${
                flags.includes(flag) ? "border-ink bg-ink-wash text-ink" : "border-rule bg-sheet text-pencil"
              }`}
            >
              <input type="checkbox" checked={flags.includes(flag)} onChange={() => toggleFlag(flag)} className="sr-only" />
              <code className="font-mono font-bold">{flag}</code>
              <span>{t.tools.regex.flagNames[flag]}</span>
            </label>
          ))}
        </fieldset>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <CodeArea label={t.tools.regex.text} value={text} onChange={(e) => setText(e.target.value)} rows={8} />
        <div className="space-y-1.5">
          <p className="text-[0.8125rem] font-semibold">{t.tools.output}</p>
          <pre className="min-h-40 overflow-auto rounded-md border border-rule bg-paper px-3 py-2 font-mono text-[0.8125rem] leading-relaxed whitespace-pre-wrap break-all">
            {highlighted}
          </pre>
        </div>
      </div>

      {result &&
        (result.ok ? (
          <div className="space-y-3">
            <Verdict ok={result.matches.length > 0}>
              {result.matches.length > 0 ? t.tools.regex.matches(result.matches.length) : t.tools.regex.noMatch}
            </Verdict>
            {result.matches.some((m) => m.length > 1) && (
              <ol className="space-y-2 text-sm">
                {result.matches.slice(0, 20).map((m, i) => (
                  <li key={i} className="rounded-md border border-rule bg-sheet px-3 py-2">
                    <p className="font-semibold">
                      {t.tools.regex.match(i + 1)}{" "}
                      <code className="ml-1 rounded bg-highlighter px-1 font-mono">{m[0]}</code>
                    </p>
                    <ul className="mt-1 flex flex-wrap gap-x-4 text-pencil">
                      {m.slice(1).map((group, g) => (
                        <li key={g}>
                          {t.tools.regex.group(String(g + 1))}{" "}
                          <code className="font-mono text-graphite">{group ?? "∅"}</code>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            )}
          </div>
        ) : (
          <Verdict ok={false}>{t.tools.regex.invalid(result.message)}</Verdict>
        ))}
    </div>
  );
}
