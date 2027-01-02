import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { frontCatalog, frontCities, frontPosts, frontPromos, frontRates, frontReviews, frontSold, frontStore, frontTranslations } from "@/server/front";
import { ENTRY, can } from "@/lib/access";
import { moneyIn } from "@/lib/countries";
import { EN } from "@/lib/en";
import { deepT, type Dict, translator } from "@/lib/i18n";
import { currentStaff } from "@/server/auth";
import { renderMarkdown } from "@/server/content";
import { currencyOf, visitorCountry, visitorLang } from "@/server/lang";
import { getBase } from "./base";
import type { SectionData } from "./sections";

export type FrontParams = { params: Promise<{ store: string }> };

/** Boutique publique, dans la langue et la monnaie du visiteur. En brouillon, visible seulement par l'équipe connectée. */
export const loadFront = async (params: FrontParams["params"]) => front((await params).store);

const front = cache(async (slug: string) => {
  const store = await frontStore(slug);
  if (!store) notFound();
  if (store.status !== "active") {
    const staff = await currentStaff();
    if (!staff || !ENTRY.some(([a]) => can(staff, a, store.id))) notFound();
  }
  const [base, catalog, posts, allCities, sales, { promos, popups, hasCode }, reviews, rates] = await Promise.all([getBase(store.slug), frontCatalog(store.id), frontPosts(store.id), frontCities(store.id), frontSold(store.id), frontPromos(store.id), frontReviews(store), frontRates()]);
  const lang = store.settings.english ? await visitorLang() : "fr";
  const dict: Dict | null = lang === "en" ? { ...EN, ...(await frontTranslations(store.id)) } : null, t = translator(dict);
  // Un pays coché mais sans ville ne peut pas être livré : il n'est pas proposé.
  const served = store.settings.countries.filter((c) => allCities.some((x) => x.country === c)), countries = served.length ? served : store.settings.countries.slice(0, 1);
  const country = await visitorCountry(countries.join(",")), cur = currencyOf(country, rates);
  const now = Date.now(), bySku = new Map(sales);
  const products = deepT(catalog.products.filter((p) => p.status === "active"), dict);
  const sold = (p: (typeof products)[number]) => p.variants.reduce((n, v) => n + (bySku.get(v.sku) ?? 0), 0);
  const data: SectionData = {
    products,
    best: [...products].sort((a, b) => sold(b) - sold(a)).map((p) => p.slug),
    // Un rayon sans produit en vente n'est pas montré aux clients.
    categories: deepT(catalog.categories.filter((c) => products.some((p) => p.categoryPath === c.path || p.categoryPath.startsWith(`${c.path}/`))), dict),
    posts: posts.map(({ slug: s, title, excerpt, category, minutes, productSlugs }) => ({ slug: s, title: t(title), excerpt: t(excerpt), category: t(category), minutes, image: products.find((p) => p.slug === productSlugs[0])?.images[0] ?? null })),
    heroImage: store.heroImage, promos: deepT(promos, dict), reviews, now, dict, cur,
  };
  // Boutons de commande choisis par la boutique. Il en reste toujours un, même si le numéro WhatsApp a été retiré.
  const { addToCart, buyNow, quick, whatsapp } = store.settings.productPage, wa = whatsapp ? store.contact.whatsapp : "";
  const buy = { cart: addToCart, direct: buyNow || (!addToCart && !wa), quick, whatsapp: wa };
  return {
    buy,
    store: { ...store, tagline: t(store.tagline), theme: { ...store.theme, shop: deepT(store.theme.shop, dict) }, settings: { ...store.settings, productPage: deepT(store.settings.productPage, dict) } },
    base, data, posts: posts.map((p) => ({ ...p, title: t(p.title), excerpt: t(p.excerpt), category: t(p.category), bodyHtml: dict?.[p.bodyMd] ? renderMarkdown(dict[p.bodyMd]!) : p.bodyHtml })),
    cities: allCities.filter((c) => c.country === country), country, countries, promos: data.promos, popups: deepT(popups, dict), hasCode, now, lang, dict, t, cur, money: moneyIn(cur),
  };
});

/** Titre d'une page fixe, dans la langue du visiteur. */
export const titled = (title: string, more: Metadata = {}) => async ({ params }: FrontParams): Promise<Metadata> => ({ ...more, title: (await loadFront(params)).t(title) });
