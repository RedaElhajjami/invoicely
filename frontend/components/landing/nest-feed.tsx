"use client";

import { useEffect, useState, type ComponentType, type ReactNode } from "react";

import { BoardIcon, CommitIcon, InvoiceIcon, PullRequestIcon, RocketIcon } from "@/components/icons";
import { useT } from "@/lib/i18n/provider";

import { useReducedMotion } from "./use-reduced-motion";

const STEP_MS = 1300;
const HOLD_MS = 4200;
const ROWS = 6;

/**
 * La démo du haut de l'accueil : une journée de dev qui se remplit toute seule
 * (commit, PR, déploiement, tâche, revue, facture payée), puis recommence.
 * Mouvement réduit : tout est affiché d'un coup, sans boucle.
 */
export function NestFeed() {
  const t = useT();
  const f = t.home.feed;
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (reduced) return;
    // +1 : une étape de plus pour que le déploiement passe « En ligne »
    const delay = shown >= ROWS + 1 ? HOLD_MS : STEP_MS;
    const id = setTimeout(() => setShown((n) => (n >= ROWS + 1 ? 0 : n + 1)), shown === 0 ? 500 : delay);
    return () => clearTimeout(id);
  }, [shown, reduced]);

  const count = reduced ? ROWS + 1 : shown;
  const deployed = count > 3;

  const rows: { Icon: ComponentType<{ size?: number }>; title: string; meta: string; side?: ReactNode }[] = [
    { Icon: CommitIcon, title: f.commit, meta: f.commitMeta },
    { Icon: PullRequestIcon, title: f.pull, meta: f.pullMeta, side: <Chip tone="paid">✓</Chip> },
    {
      Icon: RocketIcon,
      title: f.deploy,
      meta: "Vercel",
      side: deployed ? (
        <Chip tone="paid">{f.ready}</Chip>
      ) : (
        <Chip tone="ink">
          <span className="size-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" />
          {f.building}
        </Chip>
      ),
    },
    { Icon: BoardIcon, title: f.task, meta: f.taskMeta },
    { Icon: PullRequestIcon, title: f.review, meta: f.reviewMeta },
    {
      Icon: InvoiceIcon,
      title: f.invoice,
      meta: "Stripe",
      side: <span className="rounded-md bg-highlighter px-2 py-0.5 font-bold text-night">{f.amount}</span>,
    },
  ];

  return (
    <figure aria-label={f.label} className="rounded-3xl bg-night p-4 ring-1 ring-white/10 text-night-text sm:p-5">
      <figcaption className="flex items-center justify-between px-1 pb-3">
        <span className="display text-lg font-bold text-white">{f.title}</span>
        <span className="inline-flex items-center gap-2 text-xs font-semibold">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-paid opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-2 rounded-full bg-paid" />
          </span>
          {f.live}
        </span>
      </figcaption>
      <ol className="space-y-2">
        {rows.map((row, i) => (
          <li
            key={i}
            className={`flex min-h-14 items-center gap-3 rounded-xl border border-white/8 bg-white/4 px-3 py-2.5 transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none ${
              i < count ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
            }`}
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/8 text-highlighter">
              <row.Icon size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-white">{row.title}</span>
              <span className="block truncate text-xs">{row.meta}</span>
            </span>
            {row.side && <span className="shrink-0 text-sm">{row.side}</span>}
          </li>
        ))}
      </ol>
    </figure>
  );
}

function Chip({ tone, children }: { tone: "paid" | "ink"; children: ReactNode }) {
  const style = tone === "paid" ? "bg-paid/20 text-[#7fd6a6]" : "bg-white/10 text-white";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold ${style}`}>
      {children}
    </span>
  );
}
