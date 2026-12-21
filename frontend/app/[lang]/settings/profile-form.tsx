"use client";

import { useEffect, useState, type FormEvent } from "react";

import { SkeletonForm } from "@/components/skeleton";
import { apiFetch } from "@/lib/api";
import { useFormat, useT } from "@/lib/i18n/provider";
import { parseMoney } from "@/lib/money";
import type { Profile, ProfileInput } from "@/lib/types";

export function ProfileForm() {
  const t = useT();
  const f = useFormat();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState("");
  const [company, setCompany] = useState("");
  const [address, setAddress] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [hourlyRate, setHourlyRate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<Profile>("/profile")
      .then((p) => {
        setProfile(p);
        setFullName(p.full_name ?? "");
        setCompany(p.company ?? "");
        setAddress(p.address ?? "");
        setCurrency(p.currency);
        setHourlyRate(p.hourly_rate ? f.toInput(p.hourly_rate) : "");
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [f]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);

    const rate = hourlyRate.trim() === "" ? 0 : parseMoney(hourlyRate);
    if (rate === null) {
      setError(t.common.rateInvalid);
      return;
    }
    const payload: ProfileInput = {
      full_name: fullName.trim() || null,
      company: company.trim() || null,
      address: address.trim() || null,
      currency,
      hourly_rate: rate,
    };

    setSaving(true);
    try {
      setProfile(await apiFetch<Profile>("/profile", { method: "PATCH", body: JSON.stringify(payload) }));
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  if (profile === null && !error) return <SkeletonForm label={t.settings.loading} />;

  return (
    <form onSubmit={handleSubmit} aria-labelledby="profile-title" className="sheet space-y-5 p-6">
      <div>
        <h2 id="profile-title" className="text-lg font-bold">
          {t.settings.profile}
        </h2>
        <p className="mt-1 text-sm text-pencil">{t.settings.profileHint}</p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
        <label className="field">
          {t.settings.fullName}
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="input" />
        </label>
        <label className="field">
          {t.common.company}
          <input value={company} onChange={(e) => setCompany(e.target.value)} className="input" />
        </label>
        <label className="field sm:col-span-2">
          {t.common.address}
          <textarea
            rows={3}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="input"
          />
        </label>
        <label className="field">
          {t.settings.defaultCurrency}
          <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="input">
            <option value="EUR">EUR</option>
            <option value="USD">USD</option>
            <option value="MAD">MAD</option>
            <option value="GBP">GBP</option>
          </select>
        </label>
        <label className="field">
          {t.settings.hourlyRate}
          <input
            inputMode="decimal"
            placeholder={t.common.rateExample}
            value={hourlyRate}
            onChange={(e) => setHourlyRate(e.target.value)}
            className="input figures"
          />
        </label>
      </div>
      <p className="text-sm text-pencil">{t.settings.rateHelp}</p>

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="text-sm font-semibold text-paid">
          {t.settings.saved}
        </p>
      )}

      <button type="submit" disabled={saving || profile === null} className="btn btn-primary">
        {saving ? t.common.saving : t.common.save}
      </button>
    </form>
  );
}
