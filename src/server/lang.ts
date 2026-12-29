import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { COUNTRY, type Cur, FCFA, isFcfa } from "@/lib/countries";
import { EN } from "@/lib/en";
import { type Dict, type Lang, type T, translator } from "@/lib/i18n";

/** Langue choisie par le visiteur (cookie), français par défaut. */
export const visitorLang = cache(async (): Promise<Lang> => ((await cookies()).get("lang")?.value === "en" ? "en" : "fr"));
/** Traducteur des messages renvoyés par les actions publiques. */
export const visitorT = async (): Promise<T> => translator((await visitorLang()) === "en" ? EN : null);

/** Pays du visiteur parmi ceux livrés : son choix, sinon celui de sa connexion, sinon le premier de la boutique. */
export const visitorCountry = cache(async (countries: string): Promise<string> => {
  const open = countries.split(","), chosen = (await cookies()).get("pays")?.value ?? "", here = (await headers()).get("x-vercel-ip-country") ?? "";
  return open.find((c) => c === chosen) ?? open.find((c) => c === here) ?? open[0]!;
});

/** Monnaie d'un pays. Sans cours connu, les prix restent affichés en FCFA. */
export function currencyOf(country: string, rates: Dict | Record<string, number>): Cur {
  const code = COUNTRY[country]?.cur ?? "XAF";
  if (isFcfa(code)) return { code, rate: 1 };
  const rate = Number(rates[code]);
  return rate > 0 ? { code, rate } : FCFA;
}
