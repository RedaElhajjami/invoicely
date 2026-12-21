"use client";

import { useSyncExternalStore } from "react";

import { useFormat } from "@/lib/i18n/provider";

const subscribe = () => () => {};

/** « lundi 21 décembre 2026 » : la date du jour, calculée dans le navigateur (pas au build). */
export function TodayLabel() {
  const f = useFormat();
  const label = useSyncExternalStore(
    subscribe,
    () => f.date(new Date().toISOString(), "full"),
    () => "",
  );
  return <p className="font-semibold text-pencil first-letter:uppercase">{label}</p>;
}
