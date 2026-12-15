import Link from "next/link";

/** Logo : une feuille au coin plié, à l'encre pétrole. */
export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 text-lg font-extrabold tracking-tight text-ink"
    >
      <svg width="22" height="26" viewBox="0 0 22 26" aria-hidden="true">
        <path d="M2 2h12l6 6v16H2z" fill="currentColor" />
        <path d="M14 2v6h6" fill="#fff" fillOpacity="0.35" />
        <path d="M6 14h10M6 18h6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      Invoicely
    </Link>
  );
}
