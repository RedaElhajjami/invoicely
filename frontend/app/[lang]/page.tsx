import Link from "next/link";

import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { SampleInvoice } from "@/components/sample-invoice";
import { getDictionary, toLocale } from "@/lib/i18n";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const t = getDictionary(toLocale((await params).lang));
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <div className="flex items-center gap-3">
          <LanguageSwitcher />
          <Link href="/login" className="btn btn-quiet">
            {t.home.login}
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid w-full max-w-6xl items-center gap-14 px-6 pt-10 pb-24 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
          <div className="max-w-xl">
            <h1 className="text-[clamp(2.75rem,1.6rem+4.4vw,5rem)] leading-[0.95] font-black tracking-[-0.035em] [word-spacing:0.06em]">
              {t.home.title}
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-pencil">
              {t.home.intro}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/login" className="btn btn-primary btn-lg">
                {t.home.signup}
              </Link>
              <Link href="/login" className="btn btn-secondary btn-lg">
                {t.home.haveAccount}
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
              {t.home.stepsTitle}
            </h2>
            <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
              {t.home.steps.map((step, index) => (
                <li key={step.status} className="relative border-t-2 border-graphite pt-5">
                  <p className="figures text-sm font-semibold text-pencil">{t.home.step(index + 1)}</p>
                  <h3 className="mt-1 text-xl font-bold">{step.status}</h3>
                  <p className="mt-3 leading-relaxed text-pencil">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

    </div>
  );
}
