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
        {/* La promesse, et une journée de dev qui se remplit toute seule */}
        <section className="mx-auto grid w-full max-w-6xl items-center gap-14 px-6 pt-8 pb-24 lg:grid-cols-[1.1fr_1fr] lg:pt-14">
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
            <div className="mt-14 grid gap-10 lg:grid-cols-3 lg:gap-12">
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
        <section className="mx-auto grid w-full max-w-6xl items-center gap-14 px-6 py-24 lg:grid-cols-[1fr_1fr]">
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
