"use client";

import { useState } from "react";

import { AccountModePicker } from "@/components/account-mode-picker";
import { setAccountMode, useAccountMode } from "@/lib/account-mode";
import { apiFetch } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";
import type { AccountMode, Profile } from "@/lib/types";

/** Mode de compte : enregistré dès qu'on change d'option, le menu suit tout de suite. */
export function AccountModeSettings() {
  const t = useT();
  const mode = useAccountMode();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(next: AccountMode) {
    const previous = mode;
    setAccountMode(next); // affichage immédiat
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const profile = await apiFetch<Profile>("/profile", {
        method: "PATCH",
        body: JSON.stringify({ account_mode: next }),
      });
      setAccountMode(profile.account_mode);
      setSaved(true);
    } catch (e) {
      setAccountMode(previous);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="mode-title" className="sheet space-y-4 p-6">
      <div>
        <h2 id="mode-title" className="text-lg font-bold">
          {t.settings.modeTitle}
        </h2>
        <p className="mt-1 text-sm text-pencil">{t.settings.modeHint}</p>
      </div>
      <AccountModePicker value={mode} onChange={(m) => void change(m)} disabled={saving} />
      <p aria-live="polite" className="min-h-5 text-sm">
        {error ? (
          <span className="error-text">{error}</span>
        ) : (
          saved && <span className="text-paid">{t.settings.modeSaved}</span>
        )}
      </p>
    </section>
  );
}
