"use client";

import { useState } from "react";

import { createClient } from "@/lib/supabase/client";

// Appelle l'API FastAPI /me avec le JWT Supabase dans l'en-tête Authorization
export function ApiTest() {
  const [result, setResult] = useState<string>("");

  async function callApi() {
    const { data } = await createClient().auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      setResult("Pas de session");
      return;
    }

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setResult(`${res.status} : ${await res.text()}`);
    } catch (e) {
      setResult(`Erreur réseau : ${String(e)} (le backend tourne-t-il ?)`);
    }
  }

  return (
    <div className="sheet space-y-3 p-4">
      <button onClick={callApi} className="btn btn-secondary btn-sm">
        Appeler /me
      </button>
      {result && <pre className="text-xs whitespace-pre-wrap text-graphite">{result}</pre>}
    </div>
  );
}
