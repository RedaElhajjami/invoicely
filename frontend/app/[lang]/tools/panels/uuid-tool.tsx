"use client";

import { useState } from "react";

import { CopyButton } from "@/components/copy-button";
import { RefreshIcon } from "@/components/icons";
import { useT } from "@/lib/i18n/provider";

const make = (count: number) => Array.from({ length: count }, () => crypto.randomUUID());

export function UuidTool() {
  const t = useT();
  const [count, setCount] = useState(5);
  // La boîte à outils n'affiche un outil qu'une fois dans le navigateur : pas de rendu serveur ici
  const [uuids, setUuids] = useState<string[]>(() => make(5));
  const [upper, setUpper] = useState(false);
  const shown = uuids.map((u) => (upper ? u.toUpperCase() : u));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="field w-28">
          {t.tools.uuid.count}
          <input
            type="number"
            min={1}
            max={100}
            value={count}
            onChange={(e) => setCount(Math.min(100, Math.max(1, Number(e.target.value) || 1)))}
            className="input"
          />
        </label>
        <button type="button" onClick={() => setUuids(make(count))} className="btn btn-primary">
          <RefreshIcon size={16} />
          {t.tools.uuid.generate}
        </button>
        <label className="flex min-h-10 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={upper} onChange={(e) => setUpper(e.target.checked)} className="accent-ink" />
          {t.tools.uuid.uppercase}
        </label>
        <span className="flex-1" />
        <CopyButton text={shown.join("\n")} label={t.tools.uuid.copyAll} />
      </div>
      <ol className="divide-y divide-rule rounded-lg border border-rule bg-sheet">
        {shown.map((uuid) => (
          <li key={uuid} className="flex items-center justify-between gap-3 px-4 py-2">
            <code className="font-mono text-sm">{uuid}</code>
            <CopyButton text={uuid} />
          </li>
        ))}
      </ol>
    </div>
  );
}
