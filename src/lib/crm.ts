import type { Order } from "./types";

export type Customer = { key: string; phone: string; name: string; city: string; orders: Order[]; paid: number; spent: number; last: string; segment: Segment };
export type Segment = "nouveau" | "fidele" | "relancer" | "inactif";
export const SEGMENTS: Record<Segment, { label: string; tone: string }> = {
  nouveau: { label: "Nouveau", tone: "info" }, fidele: { label: "Fidèle", tone: "ok" }, relancer: { label: "À relancer", tone: "wait" }, inactif: { label: "Sans achat payé", tone: "off" },
};
export const phoneKey = (p: string) => p.replace(/\D/g, "");
export const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Clients d'une boutique, regroupés par téléphone (ou par commande s'il manque). `today` : AAAA-MM-JJ. */
export function customers(orders: Order[], today: string): Customer[] {
  const map = new Map<string, Order[]>();
  for (const o of orders) if (!o.archived) { const k = phoneKey(o.customer.phone) || o.number; map.set(k, [...(map.get(k) ?? []), o]); }
  const limit = new Date(Date.parse(today) - 60 * 86400_000).toISOString().slice(0, 10);
  return [...map].map(([key, list]) => {
    const sorted = list.sort((a, b) => b.placedAt.localeCompare(a.placedAt)), newest = sorted[0]!, paid = sorted.filter((o) => o.paymentStatus === "paid");
    const segment: Segment = !paid.length ? "inactif" : newest.placedAt.slice(0, 10) < limit ? "relancer" : paid.length > 1 ? "fidele" : "nouveau";
    return { key, phone: newest.customer.phone, name: `${newest.customer.firstName} ${newest.customer.lastName}`.trim() || "Client", city: newest.city, orders: sorted, paid: paid.length, spent: paid.reduce((s, o) => s + o.total, 0), last: newest.placedAt, segment };
  }).sort((a, b) => b.spent - a.spent);
}
