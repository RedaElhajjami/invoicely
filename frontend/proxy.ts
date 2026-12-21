import { NextResponse, type NextRequest } from "next/server";

import {
  isLocale,
  LOCALE_COOKIE,
  localeFromAcceptLanguage,
  type Locale,
} from "@/lib/i18n/config";
import { updateSession } from "@/lib/supabase/proxy";

const ONE_YEAR = 60 * 60 * 24 * 365;

function rememberLocale(response: NextResponse, locale: Locale) {
  response.cookies.set(LOCALE_COOKIE, locale, { path: "/", maxAge: ONE_YEAR, sameSite: "lax" });
}

/**
 * 1. Choisit la langue : cookie « lang », sinon la langue du navigateur.
 * 2. Réécrit l'URL en interne : /dashboard affiche app/[lang]/dashboard, l'adresse ne change pas.
 * 3. Rafraîchit la session Supabase et protège les pages privées.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // /en/dashboard tapé à la main : on garde la langue et on revient à /dashboard
  const first = pathname.split("/")[1];
  if (isLocale(first)) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(first.length + 1) || "/";
    const response = NextResponse.redirect(url);
    rememberLocale(response, first);
    return response;
  }

  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(saved) ? saved : localeFromAcceptLanguage(request.headers.get("accept-language"));

  const target = request.nextUrl.clone();
  target.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  target.search = search;

  const response = await updateSession(request, target);
  if (saved !== locale) rememberLocale(response, locale);
  return response;
}

export const config = {
  // Ignore les fichiers statiques et les images
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
