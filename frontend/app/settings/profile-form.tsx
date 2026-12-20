"use client";

import { useEffect, useState, type FormEvent } from "react";

import { SkeletonForm } from "@/components/skeleton";
import { apiFetch } from "@/lib/api";
import { centsToInput, parseMoney } from "@/lib/money";
import type { Profile, ProfileInput } from "@/lib/types";

export function ProfileForm() {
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
        setHourlyRate(p.hourly_rate ? centsToInput(p.hourly_rate) : "");
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);

    const rate = hourlyRate.trim() === "" ? 0 : parseMoney(hourlyRate);
    if (rate === null) {
      setError("Taux horaire invalide (ex. 45 ou 45,50)");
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

  if (profile === null && !error) return <SkeletonForm label="Chargement du profil" />;

  return (
    <form onSubmit={handleSubmit} aria-labelledby="profile-title" className="sheet space-y-5 p-6">
      <h2 id="profile-title" className="text-lg font-bold">
        Profil
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field">
          Nom complet
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="input" />
        </label>
        <label className="field">
          Entreprise
          <input value={company} onChange={(e) => setCompany(e.target.value)} className="input" />
        </label>
        <label className="field sm:col-span-2">
          Adresse
          <textarea
            rows={3}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="input"
          />
        </label>
        <label className="field">
          Devise par défaut
          <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="input">
            <option value="EUR">EUR</option>
            <option value="USD">USD</option>
            <option value="MAD">MAD</option>
            <option value="GBP">GBP</option>
          </select>
        </label>
        <label className="field">
          Taux horaire
          <input
            inputMode="decimal"
            placeholder="Ex. 45,00"
            value={hourlyRate}
            onChange={(e) => setHourlyRate(e.target.value)}
            className="input figures"
          />
        </label>
      </div>
      <p className="text-sm text-pencil">
        Le taux horaire sert de prix unitaire aux lignes importées depuis GitHub.
      </p>

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="text-sm font-semibold text-paid">
          Profil enregistré.
        </p>
      )}

      <button type="submit" disabled={saving || profile === null} className="btn btn-primary">
        {saving ? "Enregistrement…" : "Enregistrer"}
      </button>
    </form>
  );
}
