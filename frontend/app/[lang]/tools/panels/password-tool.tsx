"use client";

import { useState } from "react";

import { CopyButton } from "@/components/copy-button";
import { RefreshIcon } from "@/components/icons";
import { useT } from "@/lib/i18n/provider";
import { CHARSETS, generatePassword, passwordBits, type Charset } from "@/lib/tools/codec";

const ALL = Object.keys(CHARSETS) as Charset[];

export function PasswordTool() {
  const t = useT();
  const [length, setLength] = useState(20);
  const [sets, setSets] = useState<Charset[]>(ALL);
  const [password, setPassword] = useState(() => generatePassword(20, ALL));

  function regenerate(nextLength = length, nextSets = sets) {
    if (nextSets.length > 0) setPassword(generatePassword(nextLength, nextSets));
  }

  function toggle(set: Charset) {
    const next = sets.includes(set) ? sets.filter((s) => s !== set) : [...sets, set];
    if (next.length === 0) return; // au moins une famille de caractères
    setSets(next);
    regenerate(length, next);
  }

  const bits = passwordBits(length, sets);
  const [level, tone, width] =
    bits >= 100
      ? [t.tools.password.levels.strong, "bg-paid", "100%"]
      : bits >= 60
        ? [t.tools.password.levels.ok, "bg-highlighter", "66%"]
        : [t.tools.password.levels.weak, "bg-overdue", "33%"];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-rule bg-sheet px-4 py-4">
        <code className="min-w-0 flex-1 font-mono text-xl break-all sm:text-2xl">{password}</code>
        <button type="button" onClick={() => regenerate()} className="btn btn-secondary btn-sm">
          <RefreshIcon size={14} />
          {t.tools.password.generate}
        </button>
        <CopyButton text={password} />
      </div>

      <div>
        <div className="flex items-baseline justify-between text-sm">
          <span className="font-semibold">{level}</span>
          <span className="text-pencil">{t.tools.password.bits(bits)}</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-paper">
          <span className={`block h-full transition-[width] ${tone}`} style={{ width }} />
        </div>
      </div>

      <label className="field max-w-md">
        <span className="flex justify-between">
          {t.tools.password.length}
          <span className="figures">{length}</span>
        </span>
        <input
          type="range"
          min={8}
          max={64}
          value={length}
          onChange={(e) => {
            setLength(Number(e.target.value));
            regenerate(Number(e.target.value));
          }}
          className="accent-ink"
        />
      </label>

      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">{t.tools.password.charsets}</legend>
        {ALL.map((set) => (
          <label
            key={set}
            className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink ${
              sets.includes(set) ? "border-ink bg-ink-wash text-ink" : "border-rule bg-sheet text-pencil"
            }`}
          >
            <input type="checkbox" checked={sets.includes(set)} onChange={() => toggle(set)} className="accent-ink" />
            {t.tools.password.sets[set]}
          </label>
        ))}
      </fieldset>
      <p className="text-sm text-pencil">{t.tools.password.hint}</p>
    </div>
  );
}
