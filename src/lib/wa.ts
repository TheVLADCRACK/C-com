import { inCur, localTotal, moneyIn } from "./countries";
import { displayPhone } from "./format";
import type { Order } from "./types";

// Messages WhatsApp en un clic : modèle de la boutique + variables de la commande.
export type WaVars = { prenom: string; nom: string; numero: string; articles: string; /** Montant déjà écrit, dans la monnaie du client. */
  total: string; ville: string; boutique: string; lien?: string };

/** Remplace {prenom}, {nom}… ; une variable inconnue reste telle quelle. */
export const waText = (tpl: string, v: WaVars) =>
  tpl.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k as keyof WaVars]) : m)).replace(/\s+/g, " ").trim();

export const waLink = (phone: string, text: string) => `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;

export const lineList = (lines: { name: string; quantity: number }[]) => lines.map((l) => `${l.name} × ${l.quantity}`).join(", ");

export type OrderLike = { customer: { firstName: string; lastName: string; phone: string }; lines: { name: string; variant: string; quantity: number; unitPrice: number }[] } & Pick<Order, "city" | "neighborhood" | "landmark" | "shipping" | "discount" | "paymentFee" | "cur">;

/** La commande telle qu'on l'envoie sur WhatsApp : même modèle pour le client (boutique) et pour l'équipe (copier). Montants dans la monnaie du client. */
export function orderText(o: OrderLike): string {
  const total = localTotal({ lines: o.lines.map((l) => ({ price: l.unitPrice, qty: l.quantity })), shipping: o.shipping, discount: o.discount, fee: o.paymentFee }, o.cur);
  return [
    `Nom client: ${o.customer.firstName} ${o.customer.lastName}`.trim(),
    `Produit : ${o.lines.map((l) => (l.variant && l.variant !== "Standard" ? `${l.name} (${l.variant})` : l.name)).join(" + ")}`,
    `Quantite : ${o.lines.map((l) => l.quantity).join(" + ")}`,
    `Livraison : ${o.shipping > 0 ? moneyIn(o.cur)(o.shipping) : "Offerte"}`,
    `Montant total : ${inCur(total, o.cur)}`,
    `Lieu de livraison: ${[o.city, o.neighborhood, o.landmark].filter(Boolean).join(", ")}`,
    `Téléphone : ${displayPhone(o.customer.phone)}`,
  ].join("\n").replace(/[\u00a0\u202f]/g, " ");
}
