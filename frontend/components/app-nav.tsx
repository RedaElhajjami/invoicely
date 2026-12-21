"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";

import {
  ActivityIcon,
  BoardIcon,
  BranchIcon,
  ChevronIcon,
  ClientsIcon,
  CloseIcon,
  GlobeIcon,
  InvoiceIcon,
  MenuIcon,
  MoreIcon,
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
import { ACCOUNT_MODES, isFreelance, useAccountMode } from "@/lib/account-mode";
import { apiFetch } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";
import { isNavCollapsed, setNavCollapsed, subscribeNav } from "@/lib/nav";
import type { AccountMode } from "@/lib/types";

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

const LINKS: Record<NavSection, NavLink> = {
  dashboard: { key: "dashboard", href: "/dashboard", Icon: PulseIcon },
  invoices: { key: "invoices", href: "/invoices", Icon: InvoiceIcon },
  clients: { key: "clients", href: "/clients", Icon: ClientsIcon },
  activity: { key: "activity", href: "/activity", Icon: ActivityIcon },
  reviews: { key: "reviews", href: "/reviews", Icon: PullRequestIcon },
  projects: { key: "projects", href: "/projects", Icon: BoardIcon },
  sites: { key: "sites", href: "/sites", Icon: GlobeIcon },
  deploys: { key: "deploys", href: "/deploys", Icon: RocketIcon },
  tools: { key: "tools", href: "/tools", Icon: ToolsIcon },
  git: { key: "git", href: "/git", Icon: BranchIcon },
  settings: { key: "settings", href: "/settings", Icon: SettingsIcon },
};

type ModeMenu = {
  /** Freelance : l'argent d'abord, sous son propre titre. */
  business?: NavSection[];
  main: NavSection[];
  /** Le reste, rangé sous « Plus » pour garder le menu court. */
  more: NavSection[];
};

/** Mobile : les 4 pages du quotidien, en barre d'onglets en bas (comme une app). */
const TABS: Record<AccountMode, NavSection[]> = {
  freelancer: ["dashboard", "invoices", "projects", "activity"],
  student: ["projects", "activity", "git", "tools"],
  team: ["activity", "reviews", "deploys", "projects"],
};

/** Un menu par mode de compte : ce que chacun utilise tous les jours, en premier. */
const MENUS: Record<AccountMode, ModeMenu> = {
  freelancer: {
    business: ["dashboard", "invoices", "clients"],
    main: ["projects", "activity", "sites"],
    more: ["reviews", "deploys", "tools", "git"],
  },
  student: {
    main: ["projects", "activity", "git", "tools"],
    more: ["reviews", "deploys", "sites"],
  },
  team: {
    main: ["activity", "reviews", "deploys", "sites", "projects"],
    more: ["tools", "git"],
  },
};

/**
 * Menu de l'app : colonne sombre à gauche sur grand écran ; sur mobile, barre en haut + panneau.
 * Sur grand écran, un bouton replie le menu en icônes seules (choix gardé dans le navigateur).
 * `current` indique la section active (pas de usePathname : il casserait le prerender).
 */
export function AppNav({ current }: { current?: NavSection }) {
  const t = useT();
  const collapsed = useSyncExternalStore(subscribeNav, isNavCollapsed, () => false);
  const mode = useAccountMode();
  const waiting = useReviewCount();

  function item({ key, href, Icon }: NavLink, className?: string) {
    const active = key === current;
    const badge = key === "reviews" && waiting > 0 ? waiting : 0;
    return (
      <li key={key} className={className}>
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
    <>
      <MobileNav current={current} mode={mode} item={item} waiting={waiting} />
      <header className="app-sidebar hidden bg-night text-night-text lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:flex-col">
        <div className="nav-head flex items-center justify-between gap-4 px-6 pt-6 pb-8">
          <Logo href={isFreelance(mode) ? "/dashboard" : "/activity"} tone="dark" />
          <button
            type="button"
            onClick={() => setNavCollapsed(!collapsed)}
            aria-pressed={collapsed}
            aria-label={collapsed ? t.nav.expand : t.nav.collapse}
            title={collapsed ? t.nav.expand : t.nav.collapse}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-night-text transition-colors hover:bg-white/6 hover:text-white"
          >
            <SidebarIcon size={18} className="nav-toggle-icon transition-transform" />
          </button>
        </div>

        {/* Recherche rapide : pages et outils (Ctrl+K) */}
        <div className="px-3 pb-3">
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

        <nav aria-label={t.nav.menu} className="flex-1 overflow-y-auto px-3">
          {/* Les trois menus sont rendus ; le CSS n'affiche que celui du mode (<html data-mode>), sans clignotement */}
          {ACCOUNT_MODES.map((m) => {
            const menu = MENUS[m];
            const hasCurrent = current !== undefined && menu.more.includes(current);
            return (
              <div key={m} className="mode-menu" data-for={m}>
                <ul className="flex flex-col gap-1">
                  {menu.business && (
                    <>
                      {menu.business.map((key) => item(LINKS[key]))}
                      <li
                        aria-hidden="true"
                        className="nav-collapse-hide px-3 pt-5 pb-1.5 text-xs font-semibold text-night-muted"
                      >
                        {t.nav.work}
                      </li>
                      <li aria-hidden="true" className="nav-divider hidden" />
                    </>
                  )}
                  {menu.main.map((key) => item(LINKS[key]))}
                  {item(LINKS.settings)}
                  <li>
                    <details open={hasCurrent} className="nav-more group">
                      <summary className="nav-link flex cursor-pointer list-none items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold text-night-muted transition-colors hover:bg-white/6 hover:text-white [&::-webkit-details-marker]:hidden">
                        <MoreIcon size={18} />
                        <span className="nav-label flex-1">{t.nav.more}</span>
                        <ChevronIcon size={14} className="nav-collapse-hide transition-transform group-open:rotate-180" />
                      </summary>
                      <ul className="mt-1 flex flex-col gap-1">{menu.more.map((key) => item(LINKS[key]))}</ul>
                    </details>
                  </li>
                </ul>
              </div>
            );
          })}
        </nav>

        <div className="nav-foot flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-4">
          <LogoutButton />
          <div className="nav-collapse-hide">
            <LanguageSwitcher tone="dark" />
          </div>
        </div>
      </header>
      <CommandPalette />
    </>
  );
}

/**
 * Mobile : une barre fine en haut (logo, recherche, menu) et un panneau plein écran
 * qui liste toutes les pages, rangées comme sur grand écran.
 */
function MobileNav({
  current,
  mode,
  item,
  waiting,
}: {
  current?: NavSection;
  mode: AccountMode;
  waiting: number;
  item: (link: NavLink, className?: string) => ReactNode;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const tabClass =
    "relative flex h-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold transition-colors";
  const iconButton =
    "flex size-10 items-center justify-center rounded-lg text-night-text transition-colors hover:bg-white/8 hover:text-white";

  function group(title: string | null, keys: NavSection[]) {
    return (
      <div className="border-b border-white/8 py-3 last:border-b-0">
        {title && <p className="px-3 pb-1.5 text-xs font-semibold text-night-muted">{title}</p>}
        <ul className="flex flex-col gap-0.5">{keys.map((key) => item(LINKS[key]))}</ul>
      </div>
    );
  }

  return (
    <div className="lg:hidden">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 bg-night pr-2 pl-4 text-night-text">
        <Logo href={isFreelance(mode) ? "/dashboard" : "/activity"} tone="dark" />
        <button type="button" onClick={openPalette} aria-label={t.palette.open} className={iconButton}>
          <SearchIcon size={20} />
        </button>
      </header>

      {/* Barre d'onglets en bas : les pages du mode, puis « Menu » qui ouvre tout le reste */}
      <nav
        aria-label={t.nav.tabs}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/8 bg-night pb-[env(safe-area-inset-bottom)] text-night-text"
      >
        {ACCOUNT_MODES.map((m) => {
          const inMenu = current !== undefined && !TABS[m].includes(current);
          return (
            <div key={m} className="mode-menu" data-for={m}>
              <ul className="grid h-16 grid-cols-5">
                {TABS[m].map((key) => {
                  const { href, Icon } = LINKS[key];
                  const active = key === current;
                  const badge = key === "reviews" ? waiting : 0;
                  return (
                    <li key={key}>
                      <Link
                        href={href}
                        aria-current={active ? "page" : undefined}
                        className={`${tabClass} ${active ? "text-highlighter" : "text-night-muted hover:text-white"}`}
                      >
                        {active && <TabMark />}
                        <span className="relative">
                          <Icon size={22} />
                          {badge > 0 && (
                            <span
                              aria-hidden="true"
                              className="figures absolute -top-1.5 -right-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-highlighter px-1 text-[0.625rem] leading-none font-bold text-night"
                            >
                              {badge > 9 ? "9+" : badge}
                            </span>
                          )}
                        </span>
                        <span className="max-w-full truncate px-1">{t.nav.short[key]}</span>
                      </Link>
                    </li>
                  );
                })}
                <li>
                  <button
                    type="button"
                    onClick={() => setOpen(true)}
                    aria-expanded={open}
                    aria-controls="mobile-menu"
                    className={`${tabClass} w-full ${inMenu ? "text-highlighter" : "text-night-muted hover:text-white"}`}
                  >
                    {inMenu && <TabMark />}
                    <MenuIcon size={22} />
                    <span>{t.nav.menuTab}</span>
                  </button>
                </li>
              </ul>
            </div>
          );
        })}
      </nav>

      {open && (
        <div
          id="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label={t.nav.menu}
          className="sheet-up fixed inset-0 z-50 flex flex-col bg-night text-night-text"
          // Un lien du menu ferme le panneau (la page change derrière)
          onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}
        >
          <div className="flex h-14 shrink-0 items-center justify-between gap-3 pr-2 pl-4">
            <Logo href={isFreelance(mode) ? "/dashboard" : "/activity"} tone="dark" />
            <button
              type="button"
              autoFocus
              onClick={() => setOpen(false)}
              aria-label={t.nav.closeMenu}
              className={iconButton}
            >
              <CloseIcon size={22} />
            </button>
          </div>
          <nav aria-label={t.nav.menu} className="flex-1 overflow-y-auto px-3 pb-4">
            {ACCOUNT_MODES.map((m) => {
              const menu = MENUS[m];
              return (
                <div key={m} className="mode-menu" data-for={m}>
                  {menu.business && group(t.nav.business, menu.business)}
                  {group(menu.business ? t.nav.work : null, [...menu.main, "settings"])}
                  {group(t.nav.more, menu.more)}
                </div>
              );
            })}
          </nav>
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-white/10 px-5 py-4">
            <LogoutButton />
            <LanguageSwitcher tone="dark" />
          </div>
        </div>
      )}
    </div>
  );
}

/** Trait jaune au-dessus de l'onglet actif. */
function TabMark() {
  return <span aria-hidden="true" className="absolute inset-x-4 top-0 h-0.5 rounded-b bg-highlighter" />;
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
