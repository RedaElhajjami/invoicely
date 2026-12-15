import Link from "next/link";

import { Logo } from "@/components/logo";
import { SampleInvoice } from "@/components/sample-invoice";

// Le parcours d'une facture, dans l'ordre : c'est une vraie séquence.
const STEPS = [
  {
    status: "Brouillon",
    text: "Ajoutez vos lignes, la TVA et une remise. Le total se calcule pendant que vous tapez.",
  },
  {
    status: "Envoyée",
    text: "Votre client reçoit un email avec le PDF et un lien vers sa facture, sans créer de compte.",
  },
  {
    status: "Relancée",
    text: "Trois jours avant l'échéance, le jour même, puis chaque semaine de retard. Trois relances au plus.",
  },
  {
    status: "Payée",
    text: "Votre client paie par carte avec Stripe. La facture passe en payée toute seule.",
  },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <Link href="/login" className="btn btn-quiet">
          Se connecter
        </Link>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid w-full max-w-6xl items-center gap-14 px-6 pt-10 pb-24 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
          <div className="max-w-xl">
            <h1 className="text-[clamp(2.75rem,1.6rem+4.4vw,5rem)] leading-[0.95] font-black tracking-[-0.035em] [word-spacing:0.06em]">
              Des factures qui se font payer.
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-pencil">
              Invoicely est fait pour les freelances. Créez une facture en deux minutes, envoyez un
              lien à votre client, il paie par carte. Les retards sont relancés pour vous.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/login" className="btn btn-primary btn-lg">
                Créer mon compte
              </Link>
              <Link href="/login" className="btn btn-secondary btn-lg">
                J&apos;ai déjà un compte
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            {/* Une seconde feuille glissée dessous, comme sur un bureau */}
            <div
              aria-hidden="true"
              className="document absolute inset-0 translate-x-4 translate-y-4 rotate-[2.5deg] opacity-70"
            />
            <div className="relative -rotate-1">
              <SampleInvoice />
            </div>
          </div>
        </section>

        <section className="border-t border-rule bg-sheet">
          <div className="mx-auto w-full max-w-6xl px-6 py-20">
            <h2 className="max-w-xl text-3xl font-extrabold tracking-[-0.03em]">
              La vie d&apos;une facture, du brouillon au paiement
            </h2>
            <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
              {STEPS.map((step, index) => (
                <li key={step.status} className="relative border-t-2 border-graphite pt-5">
                  <p className="figures text-sm font-semibold text-pencil">Étape {index + 1}</p>
                  <h3 className="mt-1 text-xl font-bold">{step.status}</h3>
                  <p className="mt-3 leading-relaxed text-pencil">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="border-t border-rule">
        <p className="mx-auto w-full max-w-6xl px-6 py-6 text-sm text-pencil">
          Projet portfolio construit avec Next.js, FastAPI, Supabase et Stripe.
        </p>
      </footer>
    </div>
  );
}
