/** Pastille avec les initiales d'un client. La couleur dépend du nom : elle ne change jamais. */
const TONES = [
  "bg-ink-wash text-ink",
  "bg-paid-wash text-paid",
  "bg-[#fdf1c7] text-[#8a6d00]",
  "bg-[#ecebfa] text-[#5b4bb7]",
  "bg-[#fde8dc] text-[#a24a17]",
];

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

function tone(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full font-bold ${tone(name)} ${
        size === "sm" ? "size-7 text-[11px]" : "size-9 text-xs"
      }`}
    >
      {initials(name)}
    </span>
  );
}
