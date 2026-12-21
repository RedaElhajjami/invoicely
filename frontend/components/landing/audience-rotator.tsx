"use client";

import { useEffect, useState } from "react";

import { useT } from "@/lib/i18n/provider";

import { useReducedMotion } from "./use-reduced-motion";

/** « Pour les freelances / étudiants / devs en équipe » : le public change toutes les 2,4 s. */
export function AudienceRotator() {
  const t = useT();
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const audiences = t.home.audiences;

  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % audiences.length), 2400);
    return () => clearInterval(id);
  }, [reduced, audiences.length]);

  return (
    <p className="inline-flex items-center gap-2 rounded-full bg-night py-1 pr-3.5 pl-3 text-sm font-semibold text-white">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-highlighter" />
      {t.home.badgeFor}
      {/* Les lecteurs d'écran lisent la liste entière une fois, pas chaque changement */}
      <span className="sr-only">{audiences.join(", ")}</span>
      <span aria-hidden="true" className="relative inline-grid overflow-hidden text-highlighter">
        {audiences.map((audience, i) => (
          <span
            key={audience}
            className={`col-start-1 row-start-1 whitespace-nowrap transition-[transform,opacity] duration-500 ease-out motion-reduce:transition-none ${
              i === index ? "translate-y-0 opacity-100" : i === (index + audiences.length - 1) % audiences.length ? "-translate-y-full opacity-0" : "translate-y-full opacity-0"
            }`}
          >
            {audience}
          </span>
        ))}
      </span>
    </p>
  );
}
