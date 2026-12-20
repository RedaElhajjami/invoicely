import Link from "next/link";

import { Logo } from "@/components/logo";
import { LogoutButton } from "@/components/logout-button";

const LINKS = [
  { key: "dashboard", href: "/dashboard", label: "Tableau de bord" },
  { key: "invoices", href: "/invoices", label: "Factures" },
  { key: "clients", href: "/clients", label: "Clients" },
  { key: "projects", href: "/projects", label: "Projets" },
  { key: "sites", href: "/sites", label: "Sites" },
  { key: "settings", href: "/settings", label: "Réglages" },
] as const;

export type NavSection = (typeof LINKS)[number]["key"];

/** Barre de navigation. `current` indique la section active (soulignée). */
export function AppNav({ current }: { current?: NavSection }) {

  return (
    <header className="border-b border-rule bg-paper/90 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-6 py-3">
        <Logo href="/dashboard" />
        <ul className="order-last flex w-full gap-6 sm:order-none sm:w-auto">
          {LINKS.map((link) => {
            const active = link.key === current;
            return (
              <li key={link.key}>
                <Link
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`block border-b-2 py-2 text-sm font-semibold transition-colors ${
                    active
                      ? "border-ink text-ink"
                      : "border-transparent text-pencil hover:text-graphite"
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="ml-auto">
          <LogoutButton />
        </div>
      </nav>
    </header>
  );
}
