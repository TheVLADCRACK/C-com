// Import de produits : colonnes reconnues, regroupement des variantes, erreurs en clair. Aucune écriture ici.
import { fold } from "./crm";

export const COLUMNS = ["Nom", "Référence", "Variante", "Prix", "Prix barré", "Catégorie", "Description", "Statut"] as const;
const ALIAS: Record<(typeof COLUMNS)[number], string[]> = {
  Nom: ["nom", "produit", "name", "title"], "Référence": ["reference", "ref", "sku"], Variante: ["variante", "version", "variant"], Prix: ["prix", "price"],
  "Prix barré": ["prix barre", "ancien prix", "compare at price"], "Catégorie": ["categorie", "category"], Description: ["description", "accroche"], Statut: ["statut", "status"],
};
export type ImportVariant = { sku: string; title: string; price: number; compareAt: number | null };
export type ImportProduct = { name: string; category: string; short: string; active: boolean; variants: ImportVariant[] };
/** « 14 900 », « 14900 FCFA », « 14900,00 » ou « 14.900 » → 14900 ; NaN si ce n'est pas un prix. */
export const priceOf = (s: string) => { const v = s.replace(/fcfa|xaf|xof|\s/gi, "").replace(/[.,]0{1,2}$/, "").replace(/[.,](?=\d{3}(\D|$))/g, ""); return /^\d+$/.test(v) ? Number(v) : /^\d+[.,]\d+$/.test(v) ? Math.round(Number(v.replace(",", "."))) : NaN; };

export function readProducts(rows: string[][]): { products: ImportProduct[]; errors: string[] } {
  const head = (rows[0] ?? []).map((h) => fold(h.trim())), at = (c: (typeof COLUMNS)[number]) => head.findIndex((h) => ALIAS[c].includes(h));
  const col = Object.fromEntries(COLUMNS.map((c) => [c, at(c)])) as Record<(typeof COLUMNS)[number], number>;
  const lost = (["Nom", "Référence", "Prix"] as const).filter((c) => col[c] < 0);
  if (lost.length) return { products: [], errors: [`Colonne manquante : ${lost.join(", ")}. La première ligne doit porter les titres.`] };
  const errors: string[] = [], map = new Map<string, ImportProduct>(), seen = new Set<string>();
  rows.slice(1).forEach((r, i) => {
    const get = (c: (typeof COLUMNS)[number]) => (col[c] < 0 ? "" : (r[col[c]] ?? "").trim()), line = `Ligne ${i + 2}`;
    const name = get("Nom"), sku = get("Référence").toUpperCase().replace(/\s+/g, "-"), price = priceOf(get("Prix")), old = get("Prix barré") ? priceOf(get("Prix barré")) : null;
    if (name.length < 2 || name.length > 120) return void errors.push(`${line} : nom manquant ou trop long.`);
    if (!/^[A-Z0-9-]{3,40}$/.test(sku)) return void errors.push(`${line} : référence « ${sku.slice(0, 40)} » invalide (3 à 40 lettres, chiffres ou tirets).`);
    if (seen.has(sku)) return void errors.push(`${line} : référence ${sku} en double.`);
    if (!Number.isFinite(price) || price > 100_000_000) return void errors.push(`${line} : prix illisible.`);
    if (old !== null && !(old > price && old <= 100_000_000)) return void errors.push(`${line} : le prix barré doit dépasser le prix.`);
    seen.add(sku);
    const p = map.get(fold(name)) ?? { name, category: get("Catégorie"), short: get("Description").slice(0, 400), active: /^(actif|active|en ligne)$/.test(fold(get("Statut"))), variants: [] };
    p.variants.push({ sku, title: get("Variante").slice(0, 60) || "Standard", price, compareAt: old });
    map.set(fold(name), p);
  });
  for (const p of map.values()) if (p.variants.length > 30) errors.push(`« ${p.name} » : 30 variantes au plus.`);
  return { products: [...map.values()], errors };
}
