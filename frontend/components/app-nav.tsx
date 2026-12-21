"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ComponentType } from "react";

import {
  ActivityIcon,
  BoardIcon,
  BranchIcon,
  ClientsIcon,
  GlobeIcon,
  InvoiceIcon,
  PulseIcon,
  PullRequestIcon,
  RocketIcon,
  SearchIcon,
  SettingsIcon,
  SidebarIcon,
  ToolsIcon,
} from "@/components/icons";
import { CommandPalette, openPalette } from "@/components/command-palette";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { LogoutButton } from "@/components/logout-button";
import { isFreelance, useAccountMode } from "@/lib/account-mode";
import { apiFetch } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";
import { isNavCollapsed, setNavCollapsed, subscribeNav } from "@/lib/nav";

type NavLink = { key: NavSection; href: string; Icon: ComponentType<{ size?: number }> };

export type NavSection =
  | "dashboard"
  | "invoices"
  | "clients"
  | "activity"
  | "reviews"
  | "projects"
  | "sites"
  | "tools"
  | "deploys"
  | "git"
  | "settings";

// Deux groupes : l'argent (factures, clients, réservé aux freelances), puis le suivi du travail
const MONEY: NavLink[] = [
  { key: "dashboard", href: "/dashboard", Icon: PulseIcon },
  { key: "invoices", href: "/invoices", Icon: InvoiceIcon },
  { key: "clients", href: "/clients", Icon: ClientsIcon },
];
const WORK: NavLink[] = [
  { key: "activity", href: "/activity", Icon: ActivityIcon },
  { key: "reviews", href: "/reviews", Icon: PullRequestIcon },
  { key: "projects", href: "/projects", Icon: BoardIcon },
  { key: "sites", href: "/sites", Icon: GlobeIcon },
  { key: "deploys", href: "/deploys", Icon: RocketIcon },
  { key: "tools", href: "/tools", Icon: ToolsIcon },
  { key: "git", href: "/git", Icon: BranchIcon },
  { key: "settings", href: "/settings", Icon: SettingsIcon },
];

/**
 * Menu de l'app : colonne sombre à gauche sur grand écran, barre en haut sur mobile.
 * Sur grand écran, un bouton replie le menu en icônes seules (choix gardé dans le navigateur).
 * `current` indique la section active (pas de usePathname : il casserait le prerender).
 */
export function AppNav({ current }: { current?: NavSection }) {
  const t = useT();
  const collapsed = useSyncExternalStore(subscribeNav, isNavCollapsed, () => false);
  const mode = useAccountMode();
  const waiting = useReviewCount();

  function item({ key, href, Icon }: NavLink, freelanceOnly = false) {
    const active = key === current;
    const badge = key === "reviews" && waiting > 0 ? waiting : 0;
    return (
      <li key={key} className={freelanceOnly ? "freelance-only" : undefined}>
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          title={t.nav[key]}
          className={`nav-link flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
            active
              ? "bg-highlighter/12 text-highlighter"
              : "text-night-text hover:bg-white/6 hover:text-white"
          }`}
        >
          <span className="relative">
            <Icon size={18} />
            {badge > 0 && (
              <span
                aria-hidden="true"
                className="figures absolute -top-1.5 -right-2 grid h-4 min-w-4 place-items-center rounded-full bg-highlighter px-1 text-[0.625rem] leading-none font-bold text-night"
              >
                {badge > 9 ? "9+" : badge}
              </span>
            )}
          </span>
          <span className="nav-label">{t.nav[key]}</span>
          {badge > 0 && <span className="sr-only">{t.nav.reviewsWaiting(badge)}</span>}
        </Link>
      </li>
    );
  }

  return (
    <header className="bg-night text-night-text lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:flex-col app-sidebar">
      <div className="nav-head flex items-center justify-between gap-4 px-5 pt-4 pb-2 lg:px-6 lg:pt-6 lg:pb-8">
        <Logo href={isFreelance(mode) ? "/dashboard" : "/activity"} tone="dark" />
        <button
          type="button"
          onClick={() => setNavCollapsed(!collapsed)}
          aria-pressed={collapsed}
          aria-label={collapsed ? t.nav.expand : t.nav.collapse}
          title={collapsed ? t.nav.expand : t.nav.collapse}
          className="hidden size-8 shrink-0 items-center justify-center rounded-lg text-night-text transition-colors hover:bg-white/6 hover:text-white lg:flex"
        >
          <SidebarIcon size={18} className="nav-toggle-icon transition-transform" />
        </button>
        <div className="lg:hidden">
          <LanguageSwitcher tone="dark" />
        </div>
      </div>

      <CommandPalette />
      {/* Recherche rapide : pages et outils (Ctrl+K) */}
      <div className="hidden px-3 pb-3 lg:block">
        <button
          type="button"
          onClick={openPalette}
          title={`${t.palette.open} (Ctrl+K)`}
          className="nav-link flex w-full items-center gap-3 rounded-lg border border-white/10 px-3 py-2 text-sm text-night-muted transition-colors hover:border-white/20 hover:text-white"
        >
          <SearchIcon size={16} />
          <span className="nav-label flex-1 text-left">{t.palette.open}</span>
          <kbd className="nav-collapse-hide rounded bg-white/8 px-1.5 font-mono text-[0.6875rem]">Ctrl K</kbd>
        </button>
      </div>

      <nav aria-label={t.nav.menu} className="lg:flex-1 lg:px-3">
        <ul className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible lg:p-0">
          {MONEY.map((link) => item(link, true))}
          <li
            aria-hidden="true"
            className="freelance-only nav-collapse-hide hidden px-3 pt-5 pb-1.5 text-xs font-semibold text-night-muted lg:block"
          >
            {t.nav.work}
          </li>
          <li aria-hidden="true" className="freelance-only nav-divider hidden" />
          {WORK.map((link) => item(link))}
        </ul>
      </nav>

      <div className="nav-foot hidden flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-4 lg:flex">
        <LogoutButton />
        <div className="nav-collapse-hide">
          <LanguageSwitcher tone="dark" />
        </div>
      </div>
    </header>
  );
}

const REVIEWS_KEY = "invoicely:reviews-waiting";
const REVIEWS_TTL = 5 * 60 * 1000;

/** La page Revues de PR vient de recompter : le badge du menu suit. */
export function rememberReviewCount(count: number) {
  try {
    sessionStorage.setItem(REVIEWS_KEY, JSON.stringify({ at: Date.now(), count }));
  } catch {
    // navigation privée
  }
}

/** Nombre de PR qui attendent ma revue, gardé 5 minutes (la recherche GitHub est limitée). */
function useReviewCount(): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let cancelled = false;
    try {
      const cached = JSON.parse(sessionStorage.getItem(REVIEWS_KEY) ?? "null") as {
        at: number;
        count: number;
      } | null;
      if (cached && Date.now() - cached.at < REVIEWS_TTL) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture du cache du navigateur
        setCount(cached.count);
        return;
      }
    } catch {
      // cache illisible : on redemande
    }
    apiFetch<{ to_review: unknown[] }>("/activity/reviews")
      .then((report) => {
        if (cancelled) return;
        setCount(report.to_review.length);
        rememberReviewCount(report.to_review.length);
      })
      .catch(() => undefined); // pas de badge si GitHub ne répond pas
    return () => {
      cancelled = true;
    };
  }, []);
  return count;
}
