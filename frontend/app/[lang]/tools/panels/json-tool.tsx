"use client";

import { useMemo, useState } from "react";

import { CopyButton } from "@/components/copy-button";
import { useT } from "@/lib/i18n/provider";
import { jsonErrorPosition } from "@/lib/tools/codec";

import { CodeArea, CodeOutput, Toggle, Verdict } from "./shared";

const SAMPLE = '{"projet":"Devnest","pages":["Activité","Revues de PR"],"en_ligne":true}';

export function JsonTool() {
  const t = useT();
  const [input, setInput] = useState(SAMPLE);
  const [mode, setMode] = useState<"format" | "minify">("format");
  const [indent, setIndent] = useState("2");

  const result = useMemo(() => {
    if (!input.trim()) return null;
    try {
      const value: unknown = JSON.parse(input);
      const space = mode === "minify" ? undefined : indent === "tab" ? "\t" : Number(indent);
      return { ok: true as const, text: JSON.stringify(value, null, space) };
    } catch (error) {
      const at = jsonErrorPosition(input, error);
      return {
        ok: false as const,
        text: at ? t.tools.json.invalidAt(at.line, at.column) : t.tools.json.invalid,
      };
    }
  }, [input, mode, indent, t]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Toggle
          label={t.tools.output}
          value={mode}
          onChange={setMode}
          options={[
            { value: "format", label: t.tools.json.format },
            { value: "minify", label: t.tools.json.minify },
          ]}
        />
        {mode === "format" && (
          <label className="flex items-center gap-2 text-sm font-semibold">
            {t.tools.json.indent}
            <select value={indent} onChange={(e) => setIndent(e.target.value)} className="input !min-h-9 w-auto !py-1">
              <option value="2">{t.tools.json.spaces(2)}</option>
              <option value="4">{t.tools.json.spaces(4)}</option>
              <option value="tab">{t.tools.json.tab}</option>
            </select>
          </label>
        )}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <CodeArea label={t.tools.input} value={input} onChange={(e) => setInput(e.target.value)} rows={14} />
        <CodeOutput label={t.tools.output}>{result?.ok ? result.text : ""}</CodeOutput>
      </div>
      {result && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Verdict ok={result.ok}>{result.ok ? t.tools.json.valid : result.text}</Verdict>
          {result.ok && <CopyButton text={result.text} />}
        </div>
      )}
    </div>
  );
}
