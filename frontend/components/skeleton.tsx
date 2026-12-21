"use client";

import type { CSSProperties, ReactNode } from "react";

import { useT } from "@/lib/i18n/provider";

/**
 * Squelettes de chargement : ils dessinent la forme du contenu qui arrive.
 * Les lecteurs d'écran entendent seulement le libellé (« Chargement des factures »).
 */

export function Skeleton({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <span aria-hidden="true" className={`skeleton ${className}`} style={style} />;
}

function Loading({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div role="status" aria-live="polite" className={className}>
      <span className="sr-only">{label}…</span>
      {children}
    </div>
  );
}

const WIDTHS = ["72%", "54%", "64%", "46%", "68%", "58%"];

/** Quelques lignes de texte (petits panneaux). */
export function SkeletonLines({ label, count = 3 }: { label?: string; count?: number }) {
  const t = useT();
  return (
    <Loading label={label ?? t.common.loading} className="space-y-2.5">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-3.5" style={{ width: WIDTHS[i % WIDTHS.length] }} />
      ))}
    </Loading>
  );
}

/** Un tableau façon registre (listes de clients, de factures). */
export function SkeletonTable({
  label,
  rows = 5,
  columns = 3,
}: {
  label: string;
  rows?: number;
  columns?: number;
}) {
  return (
    <Loading label={label} className="sheet overflow-hidden">
      <div className="flex gap-6 border-b border-graphite px-4 py-3">
        {Array.from({ length: columns }, (_, c) => (
          <Skeleton key={c} className="h-3 w-16" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div
          key={r}
          className="flex items-center gap-6 border-b border-rule px-4 py-4 last:border-b-0"
        >
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5" style={{ width: WIDTHS[r % WIDTHS.length] }} />
            <Skeleton className="h-3 w-1/3" />
          </div>
          {Array.from({ length: columns - 1 }, (_, c) => (
            <Skeleton key={c} className="hidden h-3.5 w-20 sm:block" />
          ))}
        </div>
      ))}
    </Loading>
  );
}

/** Les chiffres du tableau de bord. */
export function SkeletonStats() {
  const t = useT();
  return (
    <Loading label={t.skeleton.figures} className="space-y-10">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-px overflow-hidden rounded border border-rule bg-rule sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-3 bg-sheet p-5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-7 w-32" />
          </div>
        ))}
      </div>
      <div className="sheet space-y-4 p-6">
        <Skeleton className="h-4 w-48" />
        <div className="flex h-40 items-end gap-2">
          {[35, 55, 40, 70, 45, 80, 60, 30, 65, 50, 75, 85].map((h, i) => (
            <Skeleton key={i} className="flex-1" style={{ height: `${h}%` }} />
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <Skeleton className="h-5 w-44" />
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    </Loading>
  );
}

/** Une facture (feuille de papier) en cours de chargement. */
export function SkeletonDocument({ label }: { label?: string }) {
  const t = useT();
  return (
    <Loading
      label={label ?? t.invoiceForm.loadingInvoice} className="document mx-auto max-w-4xl space-y-10 p-8 sm:p-12">
      <div className="flex justify-between gap-6">
        <div className="space-y-3">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-3.5 w-56" />
          <Skeleton className="h-3.5 w-44" />
        </div>
        <div className="space-y-3 text-right">
          <Skeleton className="ml-auto h-8 w-28" />
          <Skeleton className="ml-auto h-3.5 w-36" />
        </div>
      </div>
      <div className="space-y-4">
        <Skeleton className="h-3 w-full" />
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="flex justify-between gap-6">
            <Skeleton className="h-3.5" style={{ width: WIDTHS[i] }} />
            <Skeleton className="h-3.5 w-20" />
          </div>
        ))}
      </div>
      <div className="ml-auto w-64 space-y-3">
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-7 w-full" />
      </div>
    </Loading>
  );
}

/** Un formulaire (nouvelle facture, modification). */
export function SkeletonForm({ label }: { label?: string }) {
  const t = useT();
  return (
    <Loading label={label ?? t.invoiceForm.loadingForm} className="sheet space-y-6 p-6">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </div>
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
      <Skeleton className="h-10 w-40" />
    </Loading>
  );
}

/** La liste des sites surveillés. */
export function SkeletonSites() {
  const t = useT();
  return (
    <Loading label={t.sites.loading} className="sheet divide-y divide-rule">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="space-y-3 p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <Skeleton className="h-3.5 w-64" />
          <div className="flex h-8 items-end gap-px">
            {Array.from({ length: 48 }, (_, j) => (
              <Skeleton
                key={j}
                className="w-1 shrink-0"
                style={{ height: `${40 + ((j * 37) % 50)}%` }}
              />
            ))}
          </div>
        </div>
      ))}
    </Loading>
  );
}
