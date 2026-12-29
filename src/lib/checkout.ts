// Formulaire de commande réglé par boutique. Prénom, nom, téléphone et ville restent toujours : sans eux, pas de livraison.
export const FIELDS = [
  { key: "whatsapp", label: "WhatsApp différent", detail: "Case « ce numéro est aussi mon WhatsApp »." },
  { key: "email", label: "Email", detail: "Rarement utile pour une livraison." },
  { key: "neighborhood", label: "Quartier", detail: "Conseillé pour le livreur." },
  { key: "landmark", label: "Point de repère", detail: "Ex. face à la pharmacie." },
  { key: "note", label: "Note du client", detail: "Texte libre." },
] as const;
export type FieldKey = (typeof FIELDS)[number]["key"];
export type FieldMode = "off" | "on" | "required";
/** Champ ajouté par le commerçant : texte libre, ou liste si `options` est rempli. */
export type CustomField = { id: string; label: string; required: boolean; options: string[] };
export type Checkout = { fields: Record<FieldKey, FieldMode>; custom: CustomField[]; /** Lien « J'ai un code promo », s'il existe un code en cours. */ promo: boolean };

export const DEFAULT_CHECKOUT: Checkout = { fields: { whatsapp: "on", email: "on", neighborhood: "required", landmark: "on", note: "on" }, custom: [], promo: true };
/** Formulaire court de la commande rapide et de WhatsApp : ville et lieu de livraison, rien d'autre. */
export const QUICK_CHECKOUT: Checkout = { fields: { whatsapp: "off", email: "off", neighborhood: "required", landmark: "off", note: "off" }, custom: [], promo: false };
export const withCheckout = (c?: Partial<Checkout>): Checkout => ({ ...DEFAULT_CHECKOUT, ...c, fields: { ...DEFAULT_CHECKOUT.fields, ...c?.fields } });

export type Answers = Partial<Record<FieldKey, string>> & { extra: Record<string, string> };
/** Champs obligatoires laissés vides, ou réponse hors de la liste : mêmes règles dans le navigateur et sur le serveur. */
export function missing(form: Checkout, a: Answers): string[] {
  const std = FIELDS.filter((f) => f.key !== "whatsapp" && form.fields[f.key] === "required" && !a[f.key]?.trim()).map((f) => f.key as string);
  return [...std, ...form.custom.filter((c) => { const v = a.extra[c.id]?.trim() ?? ""; return v ? c.options.length > 0 && !c.options.includes(v) : c.required; }).map((c) => c.id)];
}
/** Réponses à garder sur la commande : seulement les champs affichés. */
export const extraOf = (form: Checkout, extra: Record<string, string>) => form.custom.flatMap((c) => { const value = extra[c.id]?.trim() ?? ""; return value ? [{ label: c.label, value }] : []; });
