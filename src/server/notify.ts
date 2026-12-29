import "server-only";
import { q } from "@/lib/db";
import { pushSoon } from "@/server/push";
import { availability } from "@/server/stock";
import { todayDouala } from "@/lib/format";

export type NotifyKind = "order" | "payment" | "cancel" | "cart" | "stock" | "message";

/** Ajoute une notification pour l'équipe. Ne bloque jamais l'action qui l'appelle (une alerte perdue vaut mieux qu'une commande refusée). */
export async function notify(storeId: string, kind: NotifyKind, title: string, body = "", link = "", dedupe: string | null = null) {
  pushSoon();
  await q("INSERT INTO ecom.notifications (store_id, kind, title, body, link, dedupe) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (store_id, dedupe) DO NOTHING",
    [storeId, kind, title.slice(0, 120), body.slice(0, 240), link, dedupe]).catch(() => {});
}

/** Après une commande : alerte si un article commandé passe sous le seuil de stock faible (une alerte par niveau atteint). */
export async function alertLowStock(storeId: string, slug: string, threshold: number, items: { sku: string; name: string }[]) {
  try {
    const stock = await availability(q as never, storeId);
    for (const it of items) {
      const left = stock.get(it.sku);
      if (left === undefined || left > threshold) continue;
      await notify(storeId, "stock", left === 0 ? `Rupture : ${it.name}` : `Stock faible : ${it.name}`,
        left === 0 ? "Plus aucune unité disponible. Pensez à recommander." : `Plus que ${left} unité${left > 1 ? "s" : ""} en stock.`,
        `/b/${slug}/achats`, `stock:${it.sku}:${left}:${todayDouala()}`);
    }
  } catch { /* alerte non bloquante */ }
}

/** Retours en stock : une seule alerte par article, avec le nombre de clients à prévenir. Appelée par l'entretien. */
export async function alertRestock() {
  const wait = await q<{ store_id: string; slug: string; sku: string; name: string; n: number }>(`SELECT a.store_id, s.slug, a.sku, p.name, count(*)::int n FROM ecom.stock_alerts a JOIN ecom.stores s ON s.id = a.store_id
    JOIN ecom.variants v ON v.store_id = a.store_id AND v.sku = a.sku JOIN ecom.products p ON p.id = v.product_id AND p.status = 'active' WHERE a.notified_at IS NULL GROUP BY 1, 2, 3, 4`);
  for (const id of new Set(wait.map((w) => w.store_id))) {
    const stock = await availability(q as never, id);
    for (const w of wait.filter((x) => x.store_id === id && (stock.get(x.sku) ?? 0) > 0)) {
      await q("UPDATE ecom.stock_alerts SET notified_at = now() WHERE store_id = $1 AND sku = $2 AND notified_at IS NULL", [id, w.sku]);
      await notify(id, "stock", `De retour : ${w.name}`, `${w.n} client${w.n > 1 ? "s" : ""} à prévenir sur WhatsApp.`, `/b/${w.slug}/paniers`);
    }
  }
}
