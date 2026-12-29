import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { COUNTRY, isFcfa } from "@/lib/countries";
import type { Store } from "@/lib/types";
import { FRONT_TAG } from "./auth";
import { payCountries } from "./payments";
import { getRates } from "./rates";
import * as repo from "./repo";

/**
 * Lectures des boutiques publiques, gardées une minute et vidées par chaque action de l'équipe (audit).
 * Si la base ne répond plus, la dernière version connue reste affichée. Les commandes, elles, relisent toujours la base.
 */
const kept = <A extends unknown[], R>(name: string, read: (...a: A) => Promise<R>) => cache(unstable_cache(read, [name], { tags: [FRONT_TAG], revalidate: 60 }));

// Listes entières plutôt qu'une entrée par adresse demandée : une adresse inventée ne remplit pas le cache.
const stores = kept("boutiques", () => repo.listStores());
const pages = kept("pages", (storeId: string) => repo.getPages(storeId));

/** Boutique par son nom court ou par son domaine (qui contient un point : aucun risque de confusion). */
export const frontStore = async (key: string) => (await stores()).find((s) => s.slug === key || (key.includes(".") && s.settings.domain === key)) ?? null;
export const frontPage = async (storeId: string, slug: string) => (await pages(storeId)).find((p) => p.slug === slug) ?? null;
export const frontCatalog = kept("catalogue", (storeId: string) => repo.getCatalog(storeId));
export const frontPosts = kept("articles", (storeId: string) => repo.getPosts(storeId));
export const frontCities = kept("villes", (storeId: string) => repo.getCities(storeId));
export const frontPageLinks = kept("menus", (storeId: string) => repo.getPageLinks(storeId));
/** Pays où l'on paie en ligne : seulement ceux en francs CFA, la monnaie des montants demandés. */
export const frontCountries = kept("pays", async () => (await payCountries()).filter((c) => isFcfa(COUNTRY[c]!.cur)));
export const frontSold = kept("ventes", async (storeId: string) => [...(await repo.getSoldBySku(storeId))]);
/** Fenêtres actives, promotions utiles (à venir ou en cours) et présence d'un code. Un code n'en sort que si le commerçant l'affiche lui-même. */
export const frontPromos = kept("promotions", async (storeId: string) => {
  const [all, popups] = await Promise.all([repo.getPromotions(storeId), repo.getPopups(storeId)]);
  const open = all.filter((p) => p.active && (!p.endsAt || Date.parse(p.endsAt) > Date.now()) && (p.maxUses === null || p.used < p.maxUses)).map(({ given: _g, sales: _s, ...p }) => p);
  const active = popups.filter((p) => p.active);
  // Le code d'une fenêtre « email ou WhatsApp » n'est donné qu'après l'inscription (action subscribe).
  const inPopup = new Set(active.filter((p) => p.kind !== "contact").map((p) => p.promotionId));
  return { promos: open.filter((p) => !p.code || p.banner || inPopup.has(p.id)), popups: active, hasCode: open.some((p) => p.code) };
});
export const frontRates = kept("cours", () => getRates());
export const frontTranslations = kept("traductions", (storeId: string) => repo.getTranslations(storeId));
const reviews = kept("avis", async (id: string, slug: string) => (await repo.getReviews({ id, slug } as Store)).filter((r) => r.published && r.consent));
export const frontReviews = (s: Store) => reviews(s.id, s.slug);
