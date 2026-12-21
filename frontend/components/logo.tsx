import Link from "next/link";

import {
  DEV_PATH,
  HOUSE_PATH,
  MARK_VIEWBOX,
  NEST_PATH,
  NEST_TEXT_PATH,
  WORDMARK_VIEWBOX,
} from "@/lib/logo-paths";

type Tone = "light" | "dark";

// Couleurs du logo : sur le menu sombre, traits blancs et « nest » jaune ; sur fond clair, pétrole.
const COLORS: Record<Tone, { house: string; dev: string; nest: string }> = {
  dark: { house: "#ffffff", dev: "#ffffff", nest: "#f3e04b" },
  light: { house: "#0b3236", dev: "#0b3236", nest: "#10717c" },
};
const YELLOW = "#f3e04b";

/** Le signe seul : la maison </> dans le nid jaune. */
export function LogoMark({ height = 28, tone = "light" }: { height?: number; tone?: Tone }) {
  const [, , w, h] = MARK_VIEWBOX.split(" ").map(Number);
  return (
    <svg width={Math.round((height * w) / h)} height={height} viewBox={MARK_VIEWBOX} aria-hidden="true">
      <path fillRule="evenodd" fill={COLORS[tone].house} d={HOUSE_PATH} />
      <path fillRule="evenodd" fill={YELLOW} d={NEST_PATH} />
    </svg>
  );
}

/** Le nom « Devnest » dessiné comme dans l'image de marque. */
function Wordmark({ height, tone }: { height: number; tone: Tone }) {
  const [, , w, h] = WORDMARK_VIEWBOX.split(" ").map(Number);
  return (
    <svg width={Math.round((height * w) / h)} height={height} viewBox={WORDMARK_VIEWBOX} aria-hidden="true">
      <path fillRule="evenodd" fill={COLORS[tone].dev} d={DEV_PATH} />
      <path fillRule="evenodd" fill={COLORS[tone].nest} d={NEST_TEXT_PATH} />
    </svg>
  );
}

/** Logo complet. Menu replié : seul le signe reste (le nom est dans .nav-label). */
export function Logo({ href = "/", tone = "light" }: { href?: string; tone?: Tone }) {
  return (
    <Link href={href} aria-label="Devnest" className="inline-flex items-center gap-2.5">
      <LogoMark tone={tone} />
      <span className="logo-text nav-label flex">
        <Wordmark height={18} tone={tone} />
      </span>
    </Link>
  );
}
