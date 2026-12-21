import Link from "next/link";

import { CheckIcon } from "@/components/icons";
import { AudienceRotator } from "@/components/landing/audience-rotator";
import { ModeTabs } from "@/components/landing/mode-tabs";
import { NestFeed } from "@/components/landing/nest-feed";
import { Reveal } from "@/components/landing/reveal";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { SampleInvoice } from "@/components/sample-invoice";
import { getDictionary, toLocale } from "@/lib/i18n";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const t = getDictionary(toLocale((await params).lang));

  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 py-5 sm:px-6">
        <Logo />
        <div className="flex items-center gap-1.5 sm:gap-3">
          <a href="#pricing" className="btn btn-quiet hidden sm:inline-flex">
            {t.home.pricingNav}
          </a>
          <LanguageSwitcher />
          <Link href="/login" className="btn btn-quiet px-2.5 sm:px-4">
            {t.home.login}
          </Link>
        </div>
      </header>

      <main className="flex-1">
        {/* La promesse, et une journée de dev qui se remplit toute seule */}
        <section className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-14 px-6 pt-8 pb-24 lg:grid-cols-[1.1fr_1fr] lg:pt-14">
          <div className="max-w-xl">
            <AudienceRotator />
            <h1 className="display mt-6 text-[clamp(3rem,1.6rem+5.2vw,5.5rem)] leading-[0.92] font-bold">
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
          <div className="mx-auto w-full max-w-md lg:max-w-none">
            <NestFeed />
          </div>
        </section>

        {/* Un mode par façon de travailler */}
        <section className="mx-auto w-full max-w-6xl px-6 pb-24">
          <Reveal>
            <h2 className="display max-w-2xl text-4xl font-bold sm:text-5xl">{t.home.modesTitle}</h2>
            <p className="mt-4 max-w-xl text-lg text-pencil">{t.home.modesIntro}</p>
          </Reveal>
          <ModeTabs />
        </section>

        {/* Les trois piliers, sur le fond sombre du menu de l'app */}
        <section className="bg-night text-night-text">
          <div className="mx-auto w-full max-w-6xl px-6 py-20">
            <Reveal>
              <h2 className="display max-w-2xl text-4xl font-bold text-white sm:text-5xl">{t.home.pillarsTitle}</h2>
              <p className="mt-4 max-w-xl text-lg">{t.home.pillarsIntro}</p>
            </Reveal>
            <div className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-3 lg:gap-12">
              {t.home.pillars.map((pillar, i) => (
                <Reveal key={pillar.title} delay={i * 120} className="border-t-2 border-highlighter pt-6">
                  <h3 className="display text-3xl font-bold text-white">{pillar.title}</h3>
                  <p className="mt-3 leading-relaxed">{pillar.text}</p>
                  <ul className="mt-5 space-y-2">
                    {pillar.items.map((item) => (
                      <li key={item} className="flex items-center gap-2.5 font-semibold text-white">
                        <span aria-hidden="true" className="size-1.5 rounded-full bg-highlighter" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Les factures : une fonction parmi d'autres, pour les freelances */}
        <section className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-14 px-6 py-24 lg:grid-cols-[1fr_1fr]">
          <Reveal className="order-2 mx-auto w-full max-w-md lg:order-1">
            <div className="relative -rotate-1">
              <SampleInvoice compact />
            </div>
          </Reveal>
          <Reveal delay={120} className="order-1 lg:order-2">
            <h2 className="display text-4xl font-bold sm:text-5xl">{t.home.freelanceTitle}</h2>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-pencil">{t.home.freelanceText}</p>
            <ul className="mt-7 space-y-3">
              {t.home.freelancePoints.map((point) => (
                <li key={point} className="flex items-center gap-3 font-semibold">
                  <span className="grid size-6 place-items-center rounded-full bg-paid-wash text-paid">
                    <CheckIcon size={13} strokeWidth={3} />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </Reveal>
        </section>

        {/* Tarifs : affichés seulement, le paiement viendra plus tard */}
        <section id="pricing" className="scroll-mt-6 mx-auto w-full max-w-6xl px-6 pb-24">
          <Reveal>
            <h2 className="display text-4xl font-bold sm:text-5xl">{t.home.pricingTitle}</h2>
            <p className="mt-4 max-w-xl text-lg text-pencil">{t.home.pricingIntro}</p>
          </Reveal>
          <div className="mt-12 grid grid-cols-[minmax(0,1fr)] items-stretch gap-5 lg:grid-cols-3">
            {t.home.plans.map((plan, i) => {
              const best = plan.id === "year";
              return (
                <Reveal key={plan.id} delay={i * 120} className="h-full">
                  <div
                    className={`relative flex h-full flex-col rounded-3xl p-7 transition-transform duration-300 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
                      best ? "bg-night text-night-text" : "sheet"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className={`text-lg font-bold ${best ? "text-white" : ""}`}>{plan.name}</h3>
                      {best ? (
                        <span className="rounded-full bg-highlighter px-3 py-1 text-xs font-bold text-night">
                          {t.home.pricingBest} {plan.save}
                        </span>
                      ) : (
                        plan.save && (
                          <span className="rounded-full bg-paid-wash px-3 py-1 text-xs font-bold text-paid">{plan.save}</span>
                        )
                      )}
                    </div>
                    <p className="mt-6 flex items-baseline gap-2">
                      <span className={`display text-6xl font-bold ${best ? "text-white" : ""}`}>{plan.price}</span>
                      <span className={best ? "" : "text-pencil"}>{plan.per}</span>
                    </p>
                    <p className={`mt-2 text-sm font-semibold ${best ? "text-highlighter" : "text-ink"}`}>{plan.note}</p>
                    <p className={`mt-7 text-sm font-semibold ${best ? "text-white" : ""}`}>{t.home.pricingIncluded}</p>
                    <ul className="mt-3 flex-1 space-y-2.5 text-sm">
                      {t.home.pricingFeatures.map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5">
                          <span
                            className={`mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full ${
                              best ? "bg-highlighter text-night" : "bg-ink-wash text-ink"
                            }`}
                          >
                            <CheckIcon size={11} strokeWidth={3} />
                          </span>
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href="/login"
                      className={`btn btn-lg mt-8 w-full ${best ? "bg-highlighter text-night hover:bg-white" : "btn-secondary"}`}
                    >
                      {t.home.pricingCta}
                    </Link>
                  </div>
                </Reveal>
              );
            })}
          </div>
          <Reveal delay={300}>
            <p className="mt-8 text-center text-pencil">{t.home.pricingFree}</p>
          </Reveal>
        </section>

        <section className="px-6 pb-20">
          <Reveal className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-6 rounded-3xl bg-highlighter px-8 py-10 text-night sm:px-12">
            <div>
              <h2 className="display text-3xl font-bold sm:text-4xl">{t.home.ctaTitle}</h2>
              <p className="mt-2 text-lg">{t.home.ctaText}</p>
            </div>
            <Link href="/login" className="btn btn-lg bg-night text-white hover:bg-ink-deep">
              {t.home.signup}
            </Link>
          </Reveal>
        </section>
      </main>
    </div>
  );
}
