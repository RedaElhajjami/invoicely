"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";

import type { Locale } from "./config";
import { makeFormat } from "./format";
import { getDictionary } from "./index";

const LocaleContext = createContext<Locale>("fr");

/** Donne la langue de la page à tous les composants client en dessous. */
export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

/** Les textes de la langue courante : `const t = useT(); t.nav.invoices` */
export function useT() {
  return getDictionary(useLocale());
}

/** Montants, dates et nombres au format de la langue courante. */
export function useFormat() {
  const locale = useLocale();
  return useMemo(() => makeFormat(locale), [locale]);
}
