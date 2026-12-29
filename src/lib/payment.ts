// Moyens de paiement. Le client paie le total affiché ; la commission du prestataire est retenue sur le montant reçu.

export type PayMethod = "cod" | "mobile_money" | "card";

export const PAY_METHODS: { key: PayMethod; label: string; detail: string }[] = [
  { key: "cod", label: "Paiement à la livraison", detail: "En espèces, après avoir vérifié votre colis." },
  { key: "mobile_money", label: "Mobile Money", detail: "Orange Money, MTN MoMo et autres, sur une page sécurisée." },
  { key: "card", label: "Carte bancaire", detail: "Visa ou Mastercard, sur une page sécurisée." },
];
export const PAY_LABEL: Record<PayMethod, string> = { cod: "Paiement à la livraison", mobile_money: "Mobile Money", card: "Carte bancaire" };

export const COUNTRIES: Record<string, string> = {
  CM: "Cameroun", BF: "Burkina Faso", BJ: "Bénin", CD: "RD Congo", CG: "Congo", CI: "Côte d'Ivoire", GA: "Gabon", GH: "Ghana", GN: "Guinée", GW: "Guinée-Bissau",
  KE: "Kenya", ML: "Mali", MW: "Malawi", NE: "Niger", NG: "Nigeria", RW: "Rwanda", SL: "Sierra Leone", SN: "Sénégal", TD: "Tchad", TG: "Togo", TZ: "Tanzanie", UG: "Ouganda", ZM: "Zambie",
};

export type ProviderId = "sebpay" | "saspay" | "geniuspay";
export type ProviderState = { id: ProviderId; position: number; enabled: boolean; configured: boolean; countries: string[]; methods: PayMethod[]; downUntil: number };

/**
 * Ordre d'essai pour un paiement : les prestataires sains dans l'ordre choisi, puis ceux en panne en dernier recours
 * (mieux vaut un essai qu'un refus). `avoid` : ceux qui viennent d'échouer pour ce client, repoussés à la fin.
 */
export function routeProviders(all: ProviderState[], country: string, method: PayMethod, now: number, avoid: string[] = []): ProviderId[] {
  const rank = (p: ProviderState) => (p.downUntil > now ? 2 : 0) + (avoid.includes(p.id) ? 1 : 0);
  return all.filter((p) => p.enabled && p.configured && p.countries.includes(country) && p.methods.includes(method))
    .sort((a, b) => rank(a) - rank(b) || a.position - b.position).map((p) => p.id);
}

/** Mise à l'écart après des échecs de suite : 1 min, 2, 4… 30 min au plus. */
export const downTime = (failures: number) => Math.min(60_000 * 2 ** Math.max(0, failures - 1), 30 * 60_000);
