"use client";

import { useState } from "react";

import { CheckIcon, CopyIcon } from "@/components/icons";
import { useT } from "@/lib/i18n/provider";

/** Copie un texte et le confirme pendant 1,5 s. */
export function CopyButton({ text, label }: { text: string; label?: string }) {
  const t = useT();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      disabled={!text}
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
      className="btn btn-secondary btn-sm"
    >
      {done ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
      <span aria-live="polite">{done ? t.tools.copied : (label ?? t.tools.copy)}</span>
    </button>
  );
}
