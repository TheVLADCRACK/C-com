"use server";
import { z } from "zod";
import { can } from "@/lib/access";
import { q } from "@/lib/db";
import { displayPhone, xaf } from "@/lib/format";
import { rateLimit } from "@/lib/security";
import { requireStaff } from "@/server/auth";

export type Hit = { kind: "commande" | "client" | "produit"; title: string; detail: string; href: string };

/** Recherche rapide dans les boutiques et zones ouvertes à ce membre. `slug` : seulement la boutique affichée. */
export async function search(text: string, slug: string | null): Promise<Hit[]> {
  const staff = await requireStaff();
  const t = z.string().trim().min(2).max(60).safeParse(text), s = z.string().regex(/^[a-z0-9-]{2,40}$/).nullable().parse(slug);
  if (!t.success || !(await rateLimit(`search:${staff.id}`, 120, 60))) return [];
  const like = `%${t.data.replace(/[\\%_]/g, "\\$&")}%`, digits = t.data.replace(/\D/g, "");
  const scope = "($1::uuid[] IS NULL OR s.id = ANY($1)) AND ($2::text IS NULL OR s.slug = $2)";
  const ids = staff.owner ? null : staff.storeIds;
  const [orders, products] = await Promise.all([
    can(staff, "commandes") ? q<{ slug: string; number: string; name: string; phone: string; total: number }>(
      `SELECT s.slug, o.number, concat_ws(' ', o.customer->>'firstName', o.customer->>'lastName') name, coalesce(o.customer->>'phone', '') phone, o.total
       FROM ecom.orders o JOIN ecom.stores s ON s.id = o.store_id
       WHERE ${scope} AND (o.number ILIKE $3 OR concat_ws(' ', o.customer->>'firstName', o.customer->>'lastName') ILIKE $3 OR (length($4) > 3 AND o.customer->>'phone' LIKE '%' || $4 || '%'))
       ORDER BY o.placed_at DESC LIMIT 6`, [ids, s, like, digits]) : [],
    can(staff, "catalogue") ? q<{ slug: string; store: string; product: string; name: string }>(
      `SELECT s.slug, s.name store, p.slug product, p.name FROM ecom.products p JOIN ecom.stores s ON s.id = p.store_id
       WHERE ${scope} AND p.status <> 'archived' AND (p.name ILIKE $3 OR EXISTS (SELECT 1 FROM ecom.variants v WHERE v.product_id = p.id AND v.sku ILIKE $3)) ORDER BY p.name LIMIT 5`, [ids, s, like]) : [],
  ]);
  const people = [...new Map(orders.filter((o) => o.phone).map((o) => [o.slug + o.phone, o])).values()].slice(0, 3);
  return [
    ...orders.map((o): Hit => ({ kind: "commande", title: `${o.number} · ${o.name}`, detail: xaf(o.total), href: `/b/${o.slug}/commandes/${o.number}` })),
    ...people.map((o): Hit => ({ kind: "client", title: o.name, detail: displayPhone(o.phone), href: `/b/${o.slug}/clients/${o.phone.replace(/\D/g, "")}` })),
    ...products.map((p): Hit => ({ kind: "produit", title: p.name, detail: p.store, href: `/b/${p.slug}/produits/${p.product}` })),
  ];
}
