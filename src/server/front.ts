import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import type { Store } from "@/lib/types";
import { FRONT_TAG } from "./auth";
import { payCountries } from "./payments";
import * as repo from "./repo";

/**
 * Lectures des boutiques publiques, gardées une minute et vidées par chaque action de l'équipe (audit).
 * Si la base ne répond plus, la dernière version connue reste affichée. Les commandes, elles, relisent toujours la base.
 */
const kept = <A extends unknown[], R>(name: string, read: (...a: A) => Promise<R>) => cache(unstable_cache(read, [name], { tags: [FRONT_TAG], revalidate: 60 }));

// Listes entières plutôt qu'une entrée par adresse demandée : une adresse inventée ne remplit pas le cache.
const stores = kept("boutiques", () => repo.listStores());
const pages = kept("pages", (storeId: string) => repo.getPages(storeId));

export const frontStore = async (slug: string) => (await stores()).find((s) => s.slug === slug) ?? null;
export const frontPage = async (storeId: string, slug: string) => (await pages(storeId)).find((p) => p.slug === slug) ?? null;
export const frontCatalog = kept("catalogue", (storeId: string) => repo.getCatalog(storeId));
export const frontPosts = kept("articles", (storeId: string) => repo.getPosts(storeId));
export const frontCities = kept("villes", (storeId: string) => repo.getCities(storeId));
export const frontPageLinks = kept("menus", (storeId: string) => repo.getPageLinks(storeId));
export const frontCountries = kept("pays", () => payCountries());
export const frontSold = kept("ventes", async (storeId: string) => [...(await repo.getSoldBySku(storeId))]);
/** Promotions utiles à la boutique publique : celles à venir ou en cours. Un code n'en sort que si le commerçant l'affiche lui-même. */
export const frontPromos = kept("promotions", async (storeId: string) =>
  (await repo.getPromotions(storeId)).filter((p) => p.active && (!p.endsAt || Date.parse(p.endsAt) > Date.now()) && (p.maxUses === null || p.used < p.maxUses) && (!p.code || p.banner || p.popup))
    .map(({ given: _g, sales: _s, ...p }) => p));
const reviews = kept("avis", async (id: string, slug: string) => (await repo.getReviews({ id, slug } as Store)).filter((r) => r.published && r.consent));
export const frontReviews = (s: Store) => reviews(s.id, s.slug);
