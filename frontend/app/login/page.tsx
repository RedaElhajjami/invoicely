"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Logo } from "@/components/logo";
import { SampleInvoice } from "@/components/sample-invoice";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    const supabase = createClient();

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(error.message);
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    } else {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setError(error.message);
      } else {
        setMessage("Compte créé. Confirmez votre adresse depuis l'email reçu, puis connectez-vous.");
        setMode("login");
      }
    }

    setLoading(false);
  }

  const isLogin = mode === "login";

  return (
    <div className="grid min-h-screen flex-1 lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-6 py-6 sm:px-12">
        <Logo />
        <main className="flex flex-1 items-center justify-center py-12">
          <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-6">
            <div className="space-y-2">
              <h1 className="page-title">{isLogin ? "Bon retour" : "Créer un compte"}</h1>
              <p className="text-pencil">
                {isLogin
                  ? "Connectez-vous pour retrouver vos factures."
                  : "Gratuit. Votre première facture est prête en deux minutes."}
              </p>
            </div>

            <label className="field">
              Email
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
              />
            </label>

            <label className="field">
              Mot de passe
              <input
                type="password"
                required
                minLength={6}
                autoComplete={isLogin ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input"
              />
              {!isLogin && <span className="field-hint">6 caractères minimum</span>}
            </label>

            {error && (
              <p role="alert" className="error-text">
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="rounded-md bg-paid-wash px-3 py-2 text-sm text-paid">
                {message}
              </p>
            )}

            <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
              {loading
                ? isLogin
                  ? "Connexion…"
                  : "Création du compte…"
                : isLogin
                  ? "Se connecter"
                  : "Créer mon compte"}
            </button>

            <p className="text-sm text-pencil">
              {isLogin ? "Pas encore de compte ? " : "Déjà un compte ? "}
              <button
                type="button"
                onClick={() => setMode(isLogin ? "signup" : "login")}
                className="font-semibold text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
              >
                {isLogin ? "Créer un compte" : "Se connecter"}
              </button>
            </p>
          </form>
        </main>
      </div>

      <aside
        aria-hidden="true"
        className="hidden items-center justify-center border-l border-rule bg-ink-wash px-12 lg:flex"
      >
        <div className="w-full max-w-md rotate-[1.5deg]">
          <SampleInvoice compact />
        </div>
      </aside>
    </div>
  );
}
