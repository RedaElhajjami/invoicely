import Link from "next/link";

/** Logo : une feuille au coin plié. `dark` : sur le menu sombre, feuille jaune surligneur. */
export function Logo({ href = "/", tone = "light" }: { href?: string; tone?: "light" | "dark" }) {
  const dark = tone === "dark";
  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-2 text-lg font-extrabold tracking-tight ${
        dark ? "text-white" : "text-ink"
      }`}
    >
      <svg width="22" height="26" viewBox="0 0 22 26" aria-hidden="true">
        <path d="M2 2h12l6 6v16H2z" fill={dark ? "#f3e04b" : "currentColor"} />
        <path d="M14 2v6h6" fill={dark ? "#0b3236" : "#fff"} fillOpacity={dark ? 0.25 : 0.35} />
        <path
          d="M6 14h10M6 18h6"
          stroke={dark ? "#0b3236" : "#fff"}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      <span className="logo-text nav-label">Invoicely</span>
    </Link>
  );
}
