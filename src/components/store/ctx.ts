import { notFound } from "next/navigation";
import { frontCatalog, frontCities, frontPosts, frontPromos, frontReviews, frontSold, frontStore } from "@/server/front";
import { ENTRY, can } from "@/lib/access";
import { currentStaff } from "@/server/auth";
import { getBase } from "./base";
import type { SectionData } from "./sections";

export type FrontParams = { params: Promise<{ store: string }> };

/** Boutique publique : en ligne pour tous ; en brouillon, visible seulement par l'équipe connectée. */
export async function loadFront(params: FrontParams["params"]) {
  const { store: slug } = await params;
  const store = await frontStore(slug);
  if (!store) notFound();
  if (store.status !== "active") {
    const staff = await currentStaff();
    if (!staff || !ENTRY.some(([a]) => can(staff, a, store.id))) notFound();
  }
  const [base, catalog, posts, cities, sales, promos, reviews] = await Promise.all([getBase(store.slug), frontCatalog(store.id), frontPosts(store.id), frontCities(store.id), frontSold(store.id), frontPromos(store.id), frontReviews(store)]);
  const now = Date.now();
  const products = catalog.products.filter((p) => p.status === "active"), bySku = new Map(sales);
  const sold = (p: (typeof products)[number]) => p.variants.reduce((n, v) => n + (bySku.get(v.sku) ?? 0), 0);
  const data: SectionData = {
    products,
    best: [...products].sort((a, b) => sold(b) - sold(a)).map((p) => p.slug),
    categories: catalog.categories,
    posts: posts.map(({ slug: s, title, excerpt, category, minutes, productSlugs }) => ({ slug: s, title, excerpt, category, minutes, image: products.find((p) => p.slug === productSlugs[0])?.images[0] ?? null })),
    heroImage: store.heroImage, promos, reviews, now,
  };
  return { store, base, data, cities, posts, promos, now };
}
