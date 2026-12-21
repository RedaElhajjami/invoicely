// Différence ligne par ligne entre deux textes (plus longue sous-suite commune).

export type DiffLine = { kind: "same" | "added" | "removed"; text: string; left?: number; right?: number };

export const MAX_DIFF_LINES = 3000;

export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.split(/\r?\n/);
  const b = after.split(/\r?\n/);
  if (a.length > MAX_DIFF_LINES || b.length > MAX_DIFF_LINES) throw new RangeError("too long");

  // lcs[i][j] = longueur de la plus longue sous-suite commune de a[i..] et b[j..]
  const lcs = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      lines.push({ kind: "same", text: a[i], left: i + 1, right: j + 1 });
      i++;
      j++;
    } else if (i < a.length && (j === b.length || lcs[i + 1][j] >= lcs[i][j + 1])) {
      lines.push({ kind: "removed", text: a[i], left: i + 1 });
      i++;
    } else {
      lines.push({ kind: "added", text: b[j], right: j + 1 });
      j++;
    }
  }
  return lines;
}
