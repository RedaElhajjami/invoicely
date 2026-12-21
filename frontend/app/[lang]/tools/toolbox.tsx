"use client";

import { useEffect, useState, type ComponentType } from "react";

import { useT } from "@/lib/i18n/provider";
import { isToolId, TOOL_IDS, type ToolId } from "@/lib/tools";

import { CronTool } from "./panels/cron-tool";
import { DiffTool } from "./panels/diff-tool";
import { EncodeTool } from "./panels/encode-tool";
import { JsonTool } from "./panels/json-tool";
import { JwtTool } from "./panels/jwt-tool";
import { PasswordTool } from "./panels/password-tool";
import { RegexTool } from "./panels/regex-tool";
import { TimestampTool } from "./panels/timestamp-tool";
import { UuidTool } from "./panels/uuid-tool";

const PANELS: Record<ToolId, ComponentType> = {
  json: JsonTool,
  regex: RegexTool,
  jwt: JwtTool,
  base64: () => <EncodeTool kind="base64" />,
  url: () => <EncodeTool kind="url" />,
  cron: CronTool,
  timestamp: TimestampTool,
  uuid: UuidTool,
  password: PasswordTool,
  diff: DiffTool,
};

// Petit sigle de chaque outil dans la liste : ce qu'on taperait dans le code
const GLYPHS: Record<ToolId, string> = {
  json: "{ }",
  regex: ".*",
  jwt: "eyJ",
  base64: "b64",
  url: "%20",
  cron: "* *",
  timestamp: "1.7e9",
  uuid: "v4",
  password: "***",
  diff: "±",
};

function toolFromHash(): ToolId | null {
  const id = window.location.hash.slice(1);
  return isToolId(id) ? id : null;
}

/** L'outil ouvert est dans l'adresse (#json, #cron…) : on peut le partager ou l'ouvrir avec Ctrl+K. */
export function Toolbox() {
  const t = useT();
  const [tool, setTool] = useState<ToolId | null>(null);

  useEffect(() => {
    const sync = () => setTool(toolFromHash() ?? "json");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  function open(id: ToolId) {
    history.replaceState(null, "", `#${id}`);
    setTool(id);
  }

  const Panel = tool ? PANELS[tool] : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[15rem_1fr]">
      <nav aria-label={t.tools.listLabel} className="lg:sticky lg:top-6">
        <ul className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:p-0">
          {TOOL_IDS.map((id) => {
            const active = id === tool;
            return (
              <li key={id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => open(id)}
                  aria-current={active ? "page" : undefined}
                  className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors ${
                    active ? "bg-night text-white" : "hover:bg-sheet"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`grid h-8 w-11 shrink-0 place-items-center rounded-md font-mono text-[0.6875rem] font-bold ${
                      active ? "bg-highlighter text-night" : "bg-sheet text-ink ring-1 ring-rule"
                    }`}
                  >
                    {GLYPHS[id]}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold">{t.tools.items[id].name}</span>
                    <span
                      className={`hidden truncate text-xs lg:block ${active ? "text-night-text" : "text-pencil"}`}
                    >
                      {t.tools.items[id].text}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <section aria-labelledby="tool-title" className="sheet min-w-0 p-5 sm:p-6">
        {tool && Panel && (
          <>
            <header className="mb-5">
              <h2 id="tool-title" className="display text-3xl font-bold">
                {t.tools.items[tool].name}
              </h2>
              <p className="text-pencil">{t.tools.items[tool].text}</p>
            </header>
            {/* key : chaque outil repart de zéro quand on en change */}
            <Panel key={tool} />
          </>
        )}
      </section>
    </div>
  );
}
