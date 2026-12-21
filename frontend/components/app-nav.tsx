"use client";

import Link from "next/link";

import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { LogoutButton } from "@/components/logout-button";
import { useT } from "@/lib/i18n/provider";

const LINKS = [
  { key: "dashboard", href: "/dashboard" },
  { key: "invoices", href: "/invoices" },
  { key: "clients", href: "/clients" },
  { key: "projects", href: "/projects" },
  { key: "sites", href: "/sites" },
  { key: "settings", href: "/settings" },
] as const;

export type NavSection = (typeof LINKS)[number]["key"];

/**
 * Barre de navigation. `current` indique la section active.
 * (Pas de usePathname ici : il casserait le prerender avec cacheComponents.)
 */
export function AppNav({ current }: { current?: NavSection }) {
  const t = useT();

  return (
    <header className="border-b border-rule bg-paper/90 backdrop-blur">
      <nav
        aria-label={t.nav.menu}
        className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-6 py-3"
      >
        <Logo href="/dashboard" />
        <ul className="order-last flex w-full gap-6 overflow-x-auto sm:order-none sm:w-auto">
          {LINKS.map((link) => {
            const active = link.key === current;
            return (
              <li key={link.key}>
                <Link
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`block border-b-2 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? "border-ink text-ink"
                      : "border-transparent text-pencil hover:text-graphite"
                  }`}
                >
                  {t.nav[link.key]}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="ml-auto flex items-center gap-3">
          <LanguageSwitcher />
          <LogoutButton />
        </div>
      </nav>
    </header>
  );
}
