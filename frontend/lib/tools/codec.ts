// Encodages : Base64 (UTF-8, variante URL), URL, JWT, JSON, mots de passe.

export function base64Encode(text: string, urlSafe = false): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  const encoded = btoa(binary);
  return urlSafe ? encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : encoded;
}

export function base64Decode(encoded: string): string {
  let text = encoded.trim().replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  while (text.length % 4) text += "=";
  const binary = atob(text); // lève une erreur si le texte n'est pas du Base64
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export type DecodedJwt = {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
};

export function decodeJwt(token: string): DecodedJwt {
  const parts = token.trim().replace(/^Bearer\s+/i, "").split(".");
  if (parts.length !== 3) throw new Error("parts");
  const read = (part: string) => JSON.parse(base64Decode(part)) as Record<string, unknown>;
  return { header: read(parts[0]), payload: read(parts[1]), signature: parts[2] };
}

/** Ligne et colonne d'une erreur JSON, quand le navigateur donne la position. */
export function jsonErrorPosition(text: string, error: unknown): { line: number; column: number } | null {
  const message = error instanceof Error ? error.message : "";
  const lineCol = /line (\d+) column (\d+)/.exec(message);
  if (lineCol) return { line: Number(lineCol[1]), column: Number(lineCol[2]) };
  const position = /position (\d+)/.exec(message);
  if (!position) return null;
  const before = text.slice(0, Number(position[1])).split("\n");
  return { line: before.length, column: before[before.length - 1].length + 1 };
}

// ---------- Mots de passe ----------

export const CHARSETS = {
  lower: "abcdefghijkmnopqrstuvwxyz",
  upper: "ABCDEFGHJKLMNPQRSTUVWXYZ",
  digits: "23456789",
  symbols: "!#$%&*+-=?@^_~",
} as const;

export type Charset = keyof typeof CHARSETS;

/** Entier aléatoire dans [0, max) sans biais (tirage rejeté au-delà du dernier multiple). */
function randomBelow(max: number): number {
  const limit = Math.floor(0x1_0000_0000 / max) * max;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0] >= limit);
  return buffer[0] % max;
}

/** Mot de passe avec au moins un caractère de chaque famille choisie. */
export function generatePassword(length: number, sets: Charset[]): string {
  const pools = sets.map((s) => CHARSETS[s]);
  const all = pools.join("");
  const chars = pools.map((pool) => pool[randomBelow(pool.length)]);
  while (chars.length < length) chars.push(all[randomBelow(all.length)]);
  // Mélange de Fisher-Yates : les caractères imposés ne restent pas au début
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

/** Force en bits d'entropie (longueur × log2 de la taille de l'alphabet). */
export function passwordBits(length: number, sets: Charset[]): number {
  const size = sets.reduce((n, s) => n + CHARSETS[s].length, 0);
  return size ? Math.round(length * Math.log2(size)) : 0;
}
