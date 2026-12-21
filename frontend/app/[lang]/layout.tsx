import type { Metadata } from "next";
import { Bricolage_Grotesque, Schibsted_Grotesk } from "next/font/google";

import { LOCALES } from "@/lib/i18n/config";
import { getDictionary, toLocale } from "@/lib/i18n";
import { I18nProvider } from "@/lib/i18n/provider";
import { MODE_SCRIPT } from "@/lib/account-mode-script";
import { NAV_KEY } from "@/lib/nav";

import "../globals.css";

const schibsted = Schibsted_Grotesk({
  variable: "--font-schibsted",
  subsets: ["latin", "latin-ext"],
});

// Police d'affichage (titres, grands chiffres), en version étroite grâce à l'axe wdth
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin", "latin-ext"],
  axes: ["wdth", "opsz"],
});

const NAV_SCRIPT = `try{if(localStorage.getItem("${NAV_KEY}")==="collapsed")document.documentElement.dataset.nav="collapsed"}catch(e){}`;

// Chaque page existe en deux versions, /fr/... et /en/..., générées au build
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const t = getDictionary(toLocale((await params).lang));
  return {
    title: { default: "Invoicely", template: "%s · Invoicely" },
    description: t.meta.description,
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const locale = toLocale((await params).lang);
  return (
    <html
      lang={locale}
      className={`${schibsted.variable} ${bricolage.variable} h-full`}
      // data-nav et data-mode sont posés par les scripts ci-dessous, avant que React ne prenne la main
      suppressHydrationWarning
    >
      <head>
        {/* Menu replié ou non : lu avant l'affichage, pour éviter un saut de mise en page */}
        <script dangerouslySetInnerHTML={{ __html: NAV_SCRIPT }} />
        {/* Mode de compte (freelance, étudiant, équipe) : cache les pages inutiles sans clignoter */}
        <script dangerouslySetInnerHTML={{ __html: MODE_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
