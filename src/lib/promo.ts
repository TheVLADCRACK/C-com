import { xaf } from "./format";
import { type T, translator } from "./i18n";

/** Promotions : mêmes règles dans le navigateur (affichage) et sur le serveur (montant réel). */
export const PROMO_KINDS = ["percent", "amount", "shipping", "pack", "lot", "tiers", "bogo", "gift"] as const;
/** pack : articles choisis à prix fixe · lot : N articles au choix pour un prix · tiers : prix dégressif · bogo : X achetés, Y offerts · gift : cadeau dès un montant. */
export type PromoConfig = {
  /** Produits concernés (lot, tiers, bogo). Vide : toute la catégorie. */
  slugs?: string[];
  items?: { slug: string; qty: number }[];
  qty?: number;
  tiers?: { qty: number; percent: number }[];
  buy?: number; free?: number;
  gift?: string;
};
export type Promo = {
  id: string; name: string; code: string | null; kind: (typeof PROMO_KINDS)[number]; value: number; config: PromoConfig; category: string; minSubtotal: number;
  startsAt: string; endsAt: string | null; maxUses: number | null; used: number; oncePerCustomer: boolean; active: boolean;
  banner: boolean; title: string; message: string;
};
export type PromoLine = { sku: string; productSlug: string; price: number; qty: number; category: string };
/** Quantité maximale d'un même article par commande. */
export const MAX_QTY = 10;

export type PromoState = "live" | "planned" | "ended" | "paused" | "full";
export function promoState(p: Promo, now: number): PromoState {
  if (p.endsAt && now >= Date.parse(p.endsAt)) return "ended";
  if (!p.active) return "paused";
  if (p.maxUses !== null && p.used >= p.maxUses) return "full";
  return now < Date.parse(p.startsAt) ? "planned" : "live";
}

const inside = (path: string, category: string) => !category || path === category || path.startsWith(`${category}/`);

/** L'article compte-t-il pour cette promotion ? */
export const concerns = (p: Promo, l: Pick<PromoLine, "category" | "productSlug">) =>
  p.kind === "pack" ? !!p.config.items?.some((i) => i.slug === l.productSlug) : inside(l.category, p.category) && (!p.config.slugs?.length || p.config.slugs.includes(l.productSlug));

/** Prix de chaque unité, du plus cher au moins cher : les offres prennent toujours les unités les plus avantageuses pour le client. */
const units = (lines: PromoLine[]) => lines.flatMap((l) => Array<number>(l.qty).fill(l.price)).sort((a, b) => b - a);
const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
const groups = (list: number[], size: number) => Array.from({ length: size > 0 ? Math.floor(list.length / size) : 0 }, (_, i) => list.slice(i * size, (i + 1) * size));

/** Remise en francs, jamais plus que ce qui est dû. `shipping` à null : ville pas encore choisie. */
export function promoAmount(p: Promo, lines: PromoLine[], shipping: number | null): number {
  const c = p.config, mine = lines.filter((l) => concerns(p, l)), base = sum(mine.map((l) => l.price * l.qty));
  if (p.kind === "gift") {
    // Le cadeau est une ligne de la commande, à son prix, entièrement remise : il sort ainsi du stock.
    const gift = lines.find((l) => l.sku === c.gift);
    return gift && base - (concerns(p, gift) ? gift.price : 0) >= p.minSubtotal ? gift.price : 0;
  }
  if (!base || base < p.minSubtotal) return 0;
  switch (p.kind) {
    case "percent": return Math.round((base * Math.min(p.value, 100)) / 100);
    case "amount": return Math.min(p.value, base);
    case "shipping": return shipping ?? 0;
    case "lot": return sum(groups(units(mine), c.qty ?? 0).map((g) => Math.max(0, sum(g) - p.value)));
    case "bogo": return c.buy && c.free ? sum(groups(units(mine), c.buy + c.free).map((g) => sum(g.slice(-c.free!)))) : 0;
    case "tiers": return sum([...new Set(mine.map((l) => l.productSlug))].map((slug) => {
      const same = mine.filter((l) => l.productSlug === slug), qty = sum(same.map((l) => l.qty));
      const percent = Math.max(0, ...(c.tiers ?? []).filter((t) => qty >= t.qty).map((t) => t.percent));
      return Math.round((sum(same.map((l) => l.price * l.qty)) * percent) / 100);
    }));
    case "pack": {
      const items = c.items ?? [], pool = new Map(items.map((i) => [i.slug, units(lines.filter((l) => l.productSlug === i.slug))]));
      const times = items.length ? Math.min(...items.map((i) => Math.floor(pool.get(i.slug)!.length / i.qty))) : 0;
      return Math.max(0, sum(items.map((i) => sum(pool.get(i.slug)!.slice(0, i.qty * times)))) - p.value * times);
    }
  }
}

export type Gift = PromoLine & { available: number };
export type Deal<L extends PromoLine> = { promo: Promo; amount: number; lines: L[]; gift?: string };
/** Les promotions ne se cumulent pas : la plus avantageuse pour le client s'applique. `find` : article offert, avec son stock. */
export function bestPromo<L extends PromoLine>(promos: Promo[], lines: L[], shipping: number | null, now: number, find: (sku: string) => (L & { available: number }) | undefined = () => undefined): Deal<L> | null {
  let best: Deal<L> | null = null;
  for (const promo of promos) {
    if (promoState(promo, now) !== "live") continue;
    let list = lines, gift: string | undefined;
    if (promo.kind === "gift") {
      const g = find(promo.config.gift ?? ""), have = lines.find((l) => l.sku === g?.sku)?.qty ?? 0;
      if (!g || !lines.length || g.available < have + 1) continue;
      gift = g.sku;
      list = have ? lines.map((l) => (l.sku === g.sku ? { ...l, qty: l.qty + 1 } : l)) : [...lines, { ...g, qty: 1 }];
    }
    const amount = promoAmount(promo, list, shipping);
    if (amount > (best?.amount ?? 0)) best = { promo, amount, lines: list, gift };
  }
  return best;
}

/** La promotion à montrer : celle demandée, sinon celle en cours qui se termine le plus tôt. */
export const currentPromo = (list: Promo[], now: number, id?: string) =>
  list.filter((p) => (!id || p.id === id) && promoState(p, now) === "live").sort((a, b) => (a.endsAt ?? "9").localeCompare(b.endsAt ?? "9"))[0];

export function promoLabel(p: Pick<Promo, "kind" | "value" | "config" | "minSubtotal">, t: T = translator(null), money: (n: number) => string = xaf): string {
  const c = p.config;
  switch (p.kind) {
    case "percent": return `−${p.value}\u00a0%`;
    case "amount": return `−${money(p.value)}`;
    case "shipping": return t("Livraison offerte");
    case "pack": return t("Le pack à {0}", money(p.value));
    case "lot": return t("{0} articles pour {1}", c.qty ?? 0, money(p.value));
    case "tiers": return t("Jusqu'à −{0} % selon la quantité", Math.max(0, ...(c.tiers ?? []).map((x) => x.percent)));
    case "bogo": return (c.free ?? 1) > 1 ? t("{0} achetés, {1} offerts", c.buy ?? 0, c.free!) : t("{0} achetés, 1 offert", c.buy ?? 0);
    case "gift": return t("Un cadeau dès {0}", money(p.minSubtotal));
  }
}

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
