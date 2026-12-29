import { notFound } from "next/navigation";
import type { Area } from "@/lib/access";
import { requireArea, requireStaff } from "@/server/auth";
import { getBooks, getCatalog, getCities, getOrders, getStore } from "@/server/repo";

export type StoreParams = { params: Promise<{ store: string }> };

/** Boutique de l'URL /b/[store], après contrôle de la session et du droit sur cette zone. 404 si inconnue. */
export async function openStore(params: StoreParams["params"], area: Area) {
  await requireStaff();
  const store = await getStore((await params).store);
  if (!store) notFound();
  const staff = await requireArea(area, store.id);
  return { staff, store, base: `/b/${store.slug}`, lists: store.settings.lists };
}

/** openStore, plus toutes les données de gestion (écrans de calcul). Les écrans simples lisent seulement ce qu'ils affichent. */
export async function loadStore(params: StoreParams["params"], area: Area) {
  const ctx = await openStore(params, area), { store } = ctx;
  const [orders, books, catalog, cities] = await Promise.all([getOrders(store.id), getBooks(store), getCatalog(store.id), getCities(store.id, true)]);
  // Commandes archivées (tests, doublons) : seulement dans la liste des commandes, jamais dans les calculs.
  return { ...ctx, orders: orders.filter((o) => !o.archived), allOrders: orders, books, products: catalog.products, categories: catalog.categories, cities };
}
