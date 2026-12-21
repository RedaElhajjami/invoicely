"use client";

import { useMemo, useState } from "react";

import { CopyButton } from "@/components/copy-button";
import { useT } from "@/lib/i18n/provider";
import { base64Decode, base64Encode } from "@/lib/tools/codec";

import { CodeArea, CodeOutput, Toggle, Verdict } from "./shared";

/** Base64 ou encodage URL : même écran, encoder ou décoder. */
export function EncodeTool({ kind }: { kind: "base64" | "url" }) {
  const t = useT();
  const words = kind === "base64" ? t.tools.base64 : t.tools.url;
  const [direction, setDirection] = useState<"encode" | "decode">("encode");
  const [urlSafe, setUrlSafe] = useState(false);
  const [input, setInput] = useState(kind === "base64" ? "Bonjour Devnest ✓" : "nom=Reda El Hajjami&ville=Casa");

  const result = useMemo(() => {
    if (!input) return { ok: true, text: "" };
    try {
      if (kind === "base64")
        return { ok: true, text: direction === "encode" ? base64Encode(input, urlSafe) : base64Decode(input) };
      return {
        ok: true,
        text: direction === "encode" ? encodeURIComponent(input) : decodeURIComponent(input.replace(/\+/g, " ")),
      };
    } catch {
      return { ok: false, text: "" };
    }
  }, [input, direction, urlSafe, kind]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <Toggle
          label={t.tools.output}
          value={direction}
          onChange={(d) => {
            if (result.ok && result.text) setInput(result.text); // on repart du résultat
            setDirection(d);
          }}
          options={[
            { value: "encode", label: words.encode },
            { value: "decode", label: words.decode },
          ]}
        />
        {kind === "base64" && direction === "encode" && (
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={urlSafe} onChange={(e) => setUrlSafe(e.target.checked)} className="accent-ink" />
            {t.tools.base64.urlSafe}
          </label>
        )}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <CodeArea label={t.tools.input} value={input} onChange={(e) => setInput(e.target.value)} rows={8} />
        <CodeOutput label={t.tools.output}>{result.text}</CodeOutput>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {!result.ok ? <Verdict ok={false}>{words.invalid}</Verdict> : <span />}
        <CopyButton text={result.ok ? result.text : ""} />
      </div>
    </div>
  );
}
