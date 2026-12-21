// Mode de compte : freelancer (tout), student ou team (sans factures ni clients).
// Gardé dans localStorage et posé sur <html data-mode> avant l'affichage (comme le menu),
// pour que les liens « freelance » ne clignotent pas au chargement.

import { useEffect, useSyncExternalStore } from "react";

import { apiFetch } from "@/lib/api";
import type { AccountMode, Profile } from "@/lib/types";

import { MODE_KEY } from "./account-mode-script";

export const ACCOUNT_MODES: AccountMode[] = ["freelancer", "student", "team"];
const EVENT = "invoicely:mode";

function isMode(value: unknown): value is AccountMode {
  return ACCOUNT_MODES.includes(value as AccountMode);
}

export function getAccountMode(): AccountMode {
  const mode = document.documentElement.dataset.mode;
  return isMode(mode) ? mode : "freelancer";
}

export function setAccountMode(mode: AccountMode) {
  document.documentElement.dataset.mode = mode;
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // navigation privée : relu depuis le profil au prochain chargement
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  return () => window.removeEventListener(EVENT, callback);
}

/** Factures et clients ne servent qu'aux freelances. */
export function isFreelance(mode: AccountMode) {
  return mode === "freelancer";
}

/** Page d'accueil de l'app selon le mode. */
export function homePath(mode: AccountMode) {
  return isFreelance(mode) ? "/dashboard" : "/activity";
}

let synced = false;

/** Relit le mode depuis le profil une fois par chargement (il a pu changer sur un autre appareil). */
export async function syncAccountMode(): Promise<AccountMode> {
  const profile = await apiFetch<Profile>("/profile");
  synced = true;
  setAccountMode(profile.account_mode);
  return profile.account_mode;
}

export function useAccountMode(): AccountMode {
  const mode = useSyncExternalStore(subscribe, getAccountMode, () => "freelancer" as const);
  useEffect(() => {
    if (!synced) void syncAccountMode().catch(() => undefined);
  }, []);
  return mode;
}
