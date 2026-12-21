import Link from "next/link";

import {
  BellIcon,
  BoardIcon,
  CardIcon,
  ChartIcon,
  CheckIcon,
  GlobeIcon,
  InvoiceIcon,
} from "@/components/icons";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { SampleInvoice } from "@/components/sample-invoice";
import { getDictionary, toLocale } from "@/lib/i18n";

// Une icône par fonctionnalité, dans l'ordre de t.home.features
const FEATURE_ICONS = [InvoiceIcon, CardIcon, BellIcon, ChartIcon, BoardIcon, GlobeIcon];

// Couleur du point de chaque étape : brouillon, envoyée, relancée, payée
const STEP_TONES = ["bg-pencil/50", "bg-ink", "bg-overdue", "bg-paid"];

export default async function Home({ params }: PageProps<"/[lang]">) {
  const t = getDictionary(toLocale((await params).lang));

  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-5">
        <Logo />
        <div className="flex items-center gap-3">
          <LanguageSwitcher />
          <Link href="/login" className="btn btn-quiet">
            {t.home.login}
          </Link>
        </div>
      </header>

      <main className="flex-1">
        {/* Le titre, et la facture payée : c'est la promesse */}
        <section className="mx-auto grid w-full max-w-6xl items-center gap-14 px-6 pt-8 pb-24 lg:grid-cols-[1.1fr_1fr] lg:pt-14">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-2 rounded-full bg-night px-3 py-1 text-sm font-semibold text-highlighter">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-highlighter" />
              {t.home.badge}
            </p>
            <h1 className="display mt-6 text-[clamp(3rem,1.6rem+5.2vw,5.75rem)] leading-[0.92] font-bold">
              {t.home.title}
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-pencil">{t.home.intro}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/login" className="btn btn-primary btn-lg">
                {t.home.signup}
              </Link>
              <Link href="/login" className="btn btn-secondary btn-lg">
                {t.home.haveAccount}
              </Link>
            </div>
            <ul className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-graphite">
              {t.home.proof.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span className="grid size-5 place-items-center rounded-full bg-paid-wash text-paid">
                    <CheckIcon size={12} strokeWidth={3} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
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

        {/* Les fonctionnalités, sur le fond sombre du menu de l'app */}
        <section className="bg-night text-night-text">
          <div className="mx-auto w-full max-w-6xl px-6 py-20">
            <h2 className="display max-w-2xl text-4xl font-bold text-white sm:text-5xl">
              {t.home.featuresTitle}
            </h2>
            <p className="mt-4 max-w-xl text-lg">{t.home.featuresIntro}</p>
            <ul className="mt-12 grid gap-px overflow-hidden rounded-2xl bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
              {t.home.features.map((feature, i) => {
                const Icon = FEATURE_ICONS[i];
                return (
                  <li key={feature.title} className="bg-night p-7">
                    <span className="grid size-11 place-items-center rounded-xl bg-highlighter text-night">
                      <Icon size={22} />
                    </span>
                    <h3 className="mt-5 text-lg font-bold text-white">{feature.title}</h3>
                    <p className="mt-2 leading-relaxed">{feature.text}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Le parcours d'une facture : une vraie séquence, donc numérotée */}
        <section className="mx-auto w-full max-w-6xl px-6 py-20">
          <h2 className="display max-w-xl text-4xl font-bold sm:text-5xl">{t.home.stepsTitle}</h2>
          <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {t.home.steps.map((step, index) => (
              <li key={step.status} className="relative border-t-2 border-graphite pt-5">
                <span
                  aria-hidden="true"
                  className={`absolute -top-[7px] left-0 size-3 rounded-full ${STEP_TONES[index]}`}
                />
                <p className="figures text-sm font-semibold text-pencil">{t.home.step(index + 1)}</p>
                <h3 className="display mt-1 text-2xl font-bold">{step.status}</h3>
                <p className="mt-3 leading-relaxed text-pencil">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="px-6 pb-20">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-6 rounded-3xl bg-highlighter px-8 py-10 text-night sm:px-12">
            <div>
              <h2 className="display text-3xl font-bold sm:text-4xl">{t.home.ctaTitle}</h2>
              <p className="mt-2 text-lg">{t.home.ctaText}</p>
            </div>
            <Link href="/login" className="btn btn-lg bg-night text-white hover:bg-ink-deep">
              {t.home.signup}
            </Link>
          </div>
        </section>
      </main>

    </div>
  );
}
