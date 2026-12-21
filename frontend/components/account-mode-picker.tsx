"use client";

import { ACCOUNT_MODES } from "@/lib/account-mode";
import { useT } from "@/lib/i18n/provider";
import type { AccountMode } from "@/lib/types";

/** Choix du mode de compte : trois boutons radio avec ce que chacun affiche. */
export function AccountModePicker({
  value,
  onChange,
  disabled = false,
  tone = "light",
}: {
  value: AccountMode;
  onChange: (mode: AccountMode) => void;
  disabled?: boolean;
  tone?: "light" | "compact";
}) {
  const t = useT();
  return (
    <fieldset disabled={disabled} className="space-y-2">
      <legend className="mb-2 text-[0.8125rem] font-semibold">{t.accountMode.label}</legend>
      {ACCOUNT_MODES.map((mode) => {
        const checked = mode === value;
        return (
          <label
            key={mode}
            className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink ${
              checked ? "border-ink bg-ink-wash" : "border-rule bg-sheet hover:border-pencil"
            }`}
          >
            <input
              type="radio"
              name="account-mode"
              value={mode}
              checked={checked}
              onChange={() => onChange(mode)}
              className="mt-1 accent-ink"
            />
            <span>
              <span className="block text-sm font-bold">{t.accountMode[mode].title}</span>
              {tone === "light" && (
                <span className="block text-sm text-pencil">{t.accountMode[mode].text}</span>
              )}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
