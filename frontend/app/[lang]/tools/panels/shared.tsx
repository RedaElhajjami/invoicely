"use client";

import type { ReactNode, TextareaHTMLAttributes } from "react";

/** Zone de texte en police à chasse fixe, pour du code ou des données. */
export function CodeArea({
  label,
  className = "",
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="field">
      {label}
      <textarea
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        className={`input min-h-40 resize-y font-mono text-[0.8125rem] leading-relaxed ${className}`}
        {...props}
      />
    </label>
  );
}

/** Résultat en lecture seule, en police à chasse fixe. */
export function CodeOutput({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="space-y-1.5">
      <p className="text-[0.8125rem] font-semibold">{label}</p>
      <pre className="max-h-[32rem] min-h-40 overflow-auto rounded-md border border-rule bg-paper px-3 py-2 font-mono text-[0.8125rem] leading-relaxed whitespace-pre-wrap break-all">
        {children}
      </pre>
    </div>
  );
}

/** Message d'état sous un outil : vert si tout va bien, rouge sinon. */
export function Verdict({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <p role="status" className={`text-sm font-semibold ${ok ? "text-paid" : "text-overdue"}`}>
      {children}
    </p>
  );
}

/** Deux options exclusives (ex. Encoder / Décoder). */
export function Toggle<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-rule bg-sheet p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`rounded-md px-3 py-1 text-sm font-semibold transition-colors ${
            o.value === value ? "bg-night text-white" : "text-pencil hover:text-graphite"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
