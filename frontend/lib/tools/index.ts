// La liste des outils de la boîte à outils (l'ordre est celui du menu).

export const TOOL_IDS = [
  "json",
  "regex",
  "jwt",
  "base64",
  "url",
  "cron",
  "timestamp",
  "uuid",
  "password",
  "diff",
] as const;

export type ToolId = (typeof TOOL_IDS)[number];

export function isToolId(value: string): value is ToolId {
  return (TOOL_IDS as readonly string[]).includes(value);
}
