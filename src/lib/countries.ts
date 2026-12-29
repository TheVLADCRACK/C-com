// Pays de livraison : indicatif, longueur du numéro national, monnaie. Les montants sont tenus en FCFA partout ; seule l'écriture change.
import { isCmMobile, nf, normalizeCmPhone } from "./format";

type Country = { name: string; en: string; dial: string; digits: number; /** 0 à retirer devant le numéro national. */ zero?: boolean; cur: string; sample: string };
export const COUNTRY: Record<string, Country> = {
  CM: { name: "Cameroun", en: "Cameroon", dial: "237", digits: 9, cur: "XAF", sample: "6 90 00 00 00" },
  BF: { name: "Burkina Faso", en: "Burkina Faso", dial: "226", digits: 8, cur: "XOF", sample: "70 00 00 00" },
  BJ: { name: "Bénin", en: "Benin", dial: "229", digits: 10, cur: "XOF", sample: "01 90 00 00 00" },
  CD: { name: "RD Congo", en: "DR Congo", dial: "243", digits: 9, zero: true, cur: "CDF", sample: "810 000 000" },
  CF: { name: "Centrafrique", en: "Central African Republic", dial: "236", digits: 8, cur: "XAF", sample: "70 00 00 00" },
  CG: { name: "Congo", en: "Congo", dial: "242", digits: 9, cur: "XAF", sample: "06 000 00 00" },
  CI: { name: "Côte d'Ivoire", en: "Ivory Coast", dial: "225", digits: 10, cur: "XOF", sample: "07 00 00 00 00" },
  GA: { name: "Gabon", en: "Gabon", dial: "241", digits: 8, zero: true, cur: "XAF", sample: "77 00 00 00" },
  GH: { name: "Ghana", en: "Ghana", dial: "233", digits: 9, zero: true, cur: "GHS", sample: "024 000 0000" },
  GN: { name: "Guinée", en: "Guinea", dial: "224", digits: 9, cur: "GNF", sample: "620 00 00 00" },
  GQ: { name: "Guinée équatoriale", en: "Equatorial Guinea", dial: "240", digits: 9, cur: "XAF", sample: "222 000 000" },
  GW: { name: "Guinée-Bissau", en: "Guinea-Bissau", dial: "245", digits: 9, cur: "XOF", sample: "955 000 000" },
  KE: { name: "Kenya", en: "Kenya", dial: "254", digits: 9, zero: true, cur: "KES", sample: "0712 000 000" },
  ML: { name: "Mali", en: "Mali", dial: "223", digits: 8, cur: "XOF", sample: "70 00 00 00" },
  MW: { name: "Malawi", en: "Malawi", dial: "265", digits: 9, zero: true, cur: "MWK", sample: "0991 000 000" },
  NE: { name: "Niger", en: "Niger", dial: "227", digits: 8, cur: "XOF", sample: "90 00 00 00" },
  NG: { name: "Nigeria", en: "Nigeria", dial: "234", digits: 10, zero: true, cur: "NGN", sample: "0803 000 0000" },
  RW: { name: "Rwanda", en: "Rwanda", dial: "250", digits: 9, zero: true, cur: "RWF", sample: "0788 000 000" },
  SL: { name: "Sierra Leone", en: "Sierra Leone", dial: "232", digits: 8, zero: true, cur: "SLE", sample: "076 000 000" },
  SN: { name: "Sénégal", en: "Senegal", dial: "221", digits: 9, cur: "XOF", sample: "77 000 00 00" },
  TD: { name: "Tchad", en: "Chad", dial: "235", digits: 8, cur: "XAF", sample: "60 00 00 00" },
  TG: { name: "Togo", en: "Togo", dial: "228", digits: 8, cur: "XOF", sample: "90 00 00 00" },
  TZ: { name: "Tanzanie", en: "Tanzania", dial: "255", digits: 9, zero: true, cur: "TZS", sample: "0712 000 000" },
  UG: { name: "Ouganda", en: "Uganda", dial: "256", digits: 9, zero: true, cur: "UGX", sample: "0712 000 000" },
  ZM: { name: "Zambie", en: "Zambia", dial: "260", digits: 9, zero: true, cur: "ZMW", sample: "0955 000 000" },
};
export const isCountry = (c: string) => Object.hasOwn(COUNTRY, c);

/** Numéro du client → E.164. Sans indicatif, celui de son pays ; avec indicatif, tout pays connu. Null si le numéro n'est pas plausible. */
export function mobileOf(raw: string, country = "CM"): string | null {
  let d = raw.replace(/[^\d+]/g, "").replace(/^00/, "+");
  let c = COUNTRY[country] ?? COUNTRY.CM!;
  if (d.startsWith("+")) {
    const found = Object.values(COUNTRY).find((x) => d.startsWith(`+${x.dial}`));
    if (!found) return null;
    c = found;
    d = d.slice(c.dial.length + 1);
  } else if (d.startsWith(c.dial) && d.length === c.dial.length + c.digits) d = d.slice(c.dial.length);
  if (c.dial === "237") { const p = normalizeCmPhone(d); return isCmMobile(p) ? p : null; }
  if (c.zero) d = d.replace(/^0/, "");
  return /^\d+$/.test(d) && d.length === c.digits ? `+${c.dial}${d}` : null;
}

/** Monnaie d'affichage : `rate` = unités pour 1 FCFA. */
export type Cur = { code: string; rate: number };
export const FCFA: Cur = { code: "XAF", rate: 1 };
export const isFcfa = (code: string) => code === "XAF" || code === "XOF";
/** Plus petit écart de prix lisible dans chaque monnaie. */
const STEP: Record<string, number> = { NGN: 50, KES: 10, CDF: 100, GNF: 500, MWK: 50, RWF: 50, TZS: 100, UGX: 100 };

/** Montant en FCFA → monnaie du client, arrondi. Un prix non nul ne tombe jamais à zéro. */
export function toLocal(amount: number, cur: Cur): number {
  if (isFcfa(cur.code) || !amount) return amount;
  const step = STEP[cur.code] ?? 1;
  return Math.max(step, Math.round((amount * cur.rate) / step) * step);
}
/** Écrit un montant déjà converti. */
export const inCur = (amount: number, cur: Cur) => `${nf(amount)}\u00a0${isFcfa(cur.code) ? "FCFA" : cur.code}`;
/** Écrit un montant FCFA dans la monnaie du client. */
export const moneyIn = (cur: Cur) => (amount: number) => inCur(toLocal(amount, cur), cur);

/** Prix d'une ligne : l'unité est arrondie d'abord, pour que l'addition tombe juste à l'œil. */
export const lineIn = (price: number, qty: number, cur: Cur) => inCur(toLocal(price, cur) * qty, cur);

/** Total à payer dans la monnaie du client : somme des montants affichés, pour que l'addition tombe toujours juste à ses yeux. */
export const localTotal = (o: { lines: { price: number; qty: number }[]; shipping: number; discount?: number; fee?: number }, cur: Cur) =>
  Math.max(0, o.lines.reduce((n, l) => n + toLocal(l.price, cur) * l.qty, 0) + toLocal(o.shipping, cur) + toLocal(o.fee ?? 0, cur) - toLocal(o.discount ?? 0, cur));
