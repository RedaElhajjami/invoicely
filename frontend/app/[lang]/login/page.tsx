"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { AccountModePicker } from "@/components/account-mode-picker";
import { CheckIcon } from "@/components/icons";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { SampleInvoice } from "@/components/sample-invoice";
import { homePath, syncAccountMode } from "@/lib/account-mode";
import { useT } from "@/lib/i18n/provider";
import { createClient } from "@/lib/supabase/client";
import type { AccountMode } from "@/lib/types";

export default function LoginPage() {
  const router = useRouter();
  const t = useT();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accountMode, setAccountMode] = useState<AccountMode>("freelancer");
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
        // Le mode du profil décide de la page d'accueil (tableau de bord ou activité)
        const mode = await syncAccountMode().catch(() => "freelancer" as const);
        router.push(homePath(mode));
        router.refresh();
      }
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        // Lu par la base à la création du profil (mode de compte)
        options: { data: { account_mode: accountMode } },
      });
      if (error) {
        setError(error.message);
      } else {
        setMessage(t.login.created);
        setMode("login");
      }
    }

    setLoading(false);
  }

  const isLogin = mode === "login";

  return (
    <div className="grid min-h-screen flex-1 lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-6 py-6 sm:px-12">
        <div className="flex items-center justify-between gap-4">
          <Logo />
          <LanguageSwitcher />
        </div>
        <main className="flex flex-1 items-center justify-center py-12">
          <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-6">
            <div className="space-y-2">
              <h1 className="page-title">{isLogin ? t.login.welcome : t.login.signupTitle}</h1>
              <p className="text-pencil">
                {isLogin ? t.login.welcomeText : t.login.signupText}
              </p>
            </div>

            <label className="field">
              {t.common.email}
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
              {t.login.password}
              <input
                type="password"
                required
                minLength={6}
                autoComplete={isLogin ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input"
              />
              {!isLogin && <span className="field-hint">{t.login.passwordHint}</span>}
            </label>

            {!isLogin && (
              <AccountModePicker value={accountMode} onChange={setAccountMode} tone="compact" />
            )}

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
                  ? t.login.loggingIn
                  : t.login.signingUp
                : isLogin
                  ? t.login.submitLogin
                  : t.login.submitSignup}
            </button>

            <p className="text-sm text-pencil">
              {isLogin ? t.login.noAccount : t.login.haveAccount}
              <button
                type="button"
                onClick={() => setMode(isLogin ? "signup" : "login")}
                className="font-semibold text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
              >
                {isLogin ? t.login.signupTitle : t.login.submitLogin}
              </button>
            </p>
          </form>
        </main>
      </div>

      <aside className="hidden flex-col justify-center gap-12 bg-night px-12 py-12 text-night-text lg:flex xl:px-20">
        <div>
          <h2 className="display max-w-md text-4xl leading-[1.05] font-bold text-white">
            {t.login.asideTitle}
          </h2>
          <ul className="mt-6 space-y-3">
            {t.login.asidePoints.map((point) => (
              <li key={point} className="flex items-center gap-3 font-semibold">
                <span className="grid size-6 place-items-center rounded-full bg-highlighter text-night">
                  <CheckIcon size={14} strokeWidth={3} />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>
        <div aria-hidden="true" className="w-full max-w-md rotate-[1.5deg]">
          <SampleInvoice compact />
        </div>
      </aside>
    </div>
  );
}
