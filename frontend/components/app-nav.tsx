"use client";

import Link from "next/link";
import { useSyncExternalStore, type ComponentType } from "react";

import {
  BoardIcon,
  ClientsIcon,
  GlobeIcon,
  InvoiceIcon,
  PulseIcon,
  SettingsIcon,
  SidebarIcon,
} from "@/components/icons";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { LogoutButton } from "@/components/logout-button";
import { useT } from "@/lib/i18n/provider";
import { isNavCollapsed, setNavCollapsed, subscribeNav } from "@/lib/nav";

type NavLink = { key: NavSection; href: string; Icon: ComponentType<{ size?: number }> };

export type NavSection = "dashboard" | "invoices" | "clients" | "projects" | "sites" | "settings";

// Deux groupes : l'argent (factures, clients), puis le suivi du travail
const MONEY: NavLink[] = [
  { key: "dashboard", href: "/dashboard", Icon: PulseIcon },
  { key: "invoices", href: "/invoices", Icon: InvoiceIcon },
  { key: "clients", href: "/clients", Icon: ClientsIcon },
];
const WORK: NavLink[] = [
  { key: "projects", href: "/projects", Icon: BoardIcon },
  { key: "sites", href: "/sites", Icon: GlobeIcon },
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

  function item({ key, href, Icon }: NavLink) {
    const active = key === current;
    return (
      <li key={key}>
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
          <Icon size={18} />
          <span className="nav-label">{t.nav[key]}</span>
        </Link>
      </li>
    );
  }

  return (
    <header className="bg-night text-night-text lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:flex-col app-sidebar">
      <div className="nav-head flex items-center justify-between gap-4 px-5 pt-4 pb-2 lg:px-6 lg:pt-6 lg:pb-8">
        <Logo href="/dashboard" tone="dark" />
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

      <nav aria-label={t.nav.menu} className="lg:flex-1 lg:px-3">
        <ul className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible lg:p-0">
          {MONEY.map(item)}
          <li
            aria-hidden="true"
            className="nav-collapse-hide hidden px-3 pt-5 pb-1.5 text-xs font-semibold text-night-muted lg:block"
          >
            {t.nav.work}
          </li>
          <li aria-hidden="true" className="nav-divider hidden" />
          {WORK.map(item)}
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
