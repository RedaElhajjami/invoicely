"use client";

import { Skeleton } from "@/components/skeleton";
import { useT } from "@/lib/i18n/provider";

import { COLUMNS } from "./board-utils";

/** Le tableau Kanban pendant le chargement : 3 colonnes avec des cartes vides. */
export function BoardSkeleton({ columnsOnly = false }: { columnsOnly?: boolean }) {
  const t = useT();
  const columns = (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:grid-cols-3">
      {COLUMNS.map(({ status }, c) => (
        <div key={status} className="min-h-48 space-y-2 rounded border border-rule bg-paper p-3">
          <p className="mb-3 px-1 text-sm font-bold text-pencil">{t.projects.columns[status]}</p>
          {Array.from({ length: 3 - c }, (_, i) => (
            <div key={i} className="sheet space-y-2 p-3">
              <Skeleton className="h-3.5" style={{ width: `${80 - i * 15}%` }} />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );

  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <span className="sr-only">{t.projects.loading}</span>
      {!columnsOnly && (
        <div className="flex gap-2">
          {[36, 28, 32].map((w) => (
            <Skeleton key={w} className="h-9 rounded-full" style={{ width: `${w * 4}px` }} />
          ))}
        </div>
      )}
      {columns}
    </div>
  );
}
