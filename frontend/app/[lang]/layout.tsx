import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";

import { LOCALES } from "@/lib/i18n/config";
import { getDictionary, toLocale } from "@/lib/i18n";
import { I18nProvider } from "@/lib/i18n/provider";

import "../globals.css";

const schibsted = Schibsted_Grotesk({
  variable: "--font-schibsted",
  subsets: ["latin", "latin-ext"],
});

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
    <html lang={locale} className={`${schibsted.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
