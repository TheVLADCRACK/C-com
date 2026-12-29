/** Promotions : mêmes règles dans le navigateur (affichage) et sur le serveur (montant réel). */
export type Promo = {
  id: string; name: string; code: string | null; kind: "percent" | "amount" | "shipping"; value: number; category: string; minSubtotal: number;
  startsAt: string; endsAt: string | null; maxUses: number | null; used: number; oncePerCustomer: boolean; active: boolean;
  banner: boolean; popup: boolean; title: string; message: string;
};
export type PromoLine = { price: number; qty: number; category: string };

export type PromoState = "live" | "planned" | "ended" | "paused" | "full";
export function promoState(p: Promo, now: number): PromoState {
  if (p.endsAt && now >= Date.parse(p.endsAt)) return "ended";
  if (!p.active) return "paused";
  if (p.maxUses !== null && p.used >= p.maxUses) return "full";
  return now < Date.parse(p.startsAt) ? "planned" : "live";
}

const inside = (path: string, category: string) => !category || path === category || path.startsWith(`${category}/`);

/** Remise en francs, jamais plus que ce qui est dû. `shipping` à null : ville pas encore choisie. */
export function promoAmount(p: Promo, lines: PromoLine[], shipping: number | null): number {
  const base = lines.filter((l) => inside(l.category, p.category)).reduce((n, l) => n + l.price * l.qty, 0);
  if (!base || base < p.minSubtotal) return 0;
  return p.kind === "percent" ? Math.round((base * Math.min(p.value, 100)) / 100) : p.kind === "amount" ? Math.min(p.value, base) : (shipping ?? 0);
}

/** Les promotions ne se cumulent pas : la plus avantageuse pour le client s'applique. */
export function bestPromo(promos: Promo[], lines: PromoLine[], shipping: number | null, now: number): { promo: Promo; amount: number } | null {
  let best: { promo: Promo; amount: number } | null = null;
  for (const promo of promos) {
    const amount = promoState(promo, now) === "live" ? promoAmount(promo, lines, shipping) : 0;
    if (amount > (best?.amount ?? 0)) best = { promo, amount };
  }
  return best;
}

/** La promotion à montrer : celle demandée, sinon celle en cours qui se termine le plus tôt. */
export const currentPromo = (list: Promo[], now: number, id?: string) =>
  list.filter((p) => (!id || p.id === id) && promoState(p, now) === "live").sort((a, b) => (a.endsAt ?? "9").localeCompare(b.endsAt ?? "9"))[0];

const fr = (n: number) => n.toLocaleString("fr-FR").replace(/\u202f/g, "\u00a0");
export const promoLabel = (p: Pick<Promo, "kind" | "value">) => (p.kind === "percent" ? `−${p.value} %` : p.kind === "amount" ? `−${fr(p.value)} FCFA` : "Livraison offerte");

/** Temps restant découpé pour l'affichage. */
export function countdown(ms: number): [string, number][] {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [["jours", Math.floor(s / 86400)], ["heures", Math.floor(s / 3600) % 24], ["min", Math.floor(s / 60) % 60], ["s", s % 60]];
}

/** Dates locales (Douala, UTC+1 toute l'année) des opérations de l'année : AAAA-MM-JJTHH:MM. */
export function seasons(today: string): { id: string; name: string; from: string; to: string; title: string; kind: Promo["kind"]; value: number; code: string }[] {
  const y = Number(today.slice(0, 4)), iso = (d: Date) => d.toISOString().slice(0, 10), day = (base: string, n: number) => iso(new Date(Date.parse(`${base}T12:00:00Z`) + n * 86_400_000));
  // Black Friday : lendemain du quatrième jeudi de novembre, jusqu'au lundi.
  const friday = (year: number) => { const first = new Date(Date.UTC(year, 10, 1)).getUTCDay(); return `${year}-11-${String(1 + ((4 - first + 7) % 7) + 22).padStart(2, "0")}`; };
  const next = (end: (y: number) => string) => (end(y) >= today ? y : y + 1);
  const bf = friday(next((n) => day(friday(n), 3))), xmas = next((n) => `${n}-12-31`), val = next((n) => `${n}-02-14`), mum = next((n) => `${n}-05-31`), school = next((n) => `${n}-09-15`);
  return [
    { id: "flash", name: "Vente flash 24 h", from: `${today}T00:00`, to: `${day(today, 1)}T23:59`, title: "Vente flash", kind: "percent", value: 15, code: "" },
    { id: "black-friday", name: "Black Friday", from: `${bf}T00:00`, to: `${day(bf, 3)}T23:59`, title: "Black Friday", kind: "percent", value: 20, code: "" },
    { id: "fetes", name: "Fêtes de fin d'année", from: `${xmas}-12-15T00:00`, to: `${xmas}-12-31T23:59`, title: "Les fêtes commencent ici", kind: "percent", value: 10, code: "" },
    { id: "saint-valentin", name: "Saint-Valentin", from: `${val}-02-07T00:00`, to: `${val}-02-14T23:59`, title: "Pour ceux que vous aimez", kind: "percent", value: 10, code: "" },
    { id: "fete-des-meres", name: "Fête des mères", from: `${mum}-05-20T00:00`, to: `${mum}-05-31T23:59`, title: "Fête des mères", kind: "percent", value: 10, code: "" },
    { id: "rentree", name: "Rentrée", from: `${school}-08-25T00:00`, to: `${school}-09-15T23:59`, title: "Spécial rentrée", kind: "percent", value: 10, code: "" },
    { id: "bienvenue", name: "Bienvenue", from: `${today}T00:00`, to: "", title: "Bienvenue", kind: "percent", value: 10, code: "BIENVENUE" },
    { id: "livraison", name: "Livraison offerte", from: `${today}T00:00`, to: "", title: "Livraison offerte", kind: "shipping", value: 0, code: "" },
  ];
}
