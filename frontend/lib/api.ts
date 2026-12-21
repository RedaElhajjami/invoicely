import { createClient } from "@/lib/supabase/client";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Appelle l'API FastAPI depuis le navigateur en ajoutant le JWT Supabase.
 * Lève une ApiError avec le message renvoyé par l'API si la réponse n'est pas OK.
 */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data } = await createClient().auth.getSession();
  const token = data.session?.access_token;

  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = (await res.json()) as { detail?: unknown };
      message = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
    } catch {
      // réponse sans JSON : on garde le statusText
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

/** Télécharge un fichier protégé (ex. PDF) et l'ouvre dans un nouvel onglet. */
export async function openProtectedFile(
  path: string,
  errorMessage = "Téléchargement impossible",
): Promise<void> {
  const { data } = await createClient().auth.getSession();
  const token = data.session?.access_token;
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new ApiError(res.status, errorMessage);
  }
  const url = URL.createObjectURL(await res.blob());
  window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
