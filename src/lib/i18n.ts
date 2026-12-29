// Boutique en français et en anglais. Le texte français du code sert de clé : sans traduction, il reste affiché.
export type Lang = "fr" | "en";
export type Dict = Record<string, string>;
export type T = (fr: string, ...values: (string | number)[]) => string;

/** « {0} » et « {1} » dans le texte sont remplacés par les valeurs. */
export const translator = (dict: Dict | null): T => (fr, ...values) => {
  const s = (dict && Object.hasOwn(dict, fr) ? dict[fr]! : fr);
  return values.length ? s.replace(/\{(\d)\}/g, (m, i: string) => String(values[Number(i)] ?? m)) : s;
};

/** Champs techniques : adresses, identifiants, styles. Jamais traduits. */
const SKIP = new Set(["id", "slug", "sku", "href", "h", "src", "srcSet", "s", "c", "i", "g", "d", "t", "type", "key", "block", "part", "path", "parentPath", "categoryPath", "category", "productSlug", "icon", "o", "code", "kind", "companion", "image", "heroImage", "photo", "avatar", "announceHref"]);
/** Traduit tous les textes d'un contenu du commerçant (produits, sections, menus), sans toucher aux champs techniques. */
export function deepT<X>(x: X, dict: Dict | null, skip = SKIP): X {
  if (!dict) return x;
  const go = (v: unknown): unknown =>
    typeof v === "string" ? (Object.hasOwn(dict, v) ? dict[v] : v)
      : Array.isArray(v) ? v.map(go)
        : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, y]) => [k, skip.has(k) && typeof y !== "object" ? y : go(y)])) : v;
  return go(x) as X;
}

/** Tous les textes qu'un contenu afficherait, dans l'ordre et sans doublon : ce que le commerçant peut traduire. Un seul mot en minuscules est un réglage (« recent », « simple »). */
export function textsIn(...xs: unknown[]): string[] {
  const out = new Set<string>();
  const go = (v: unknown): void => {
    if (typeof v === "string") { if (/\p{L}{2}/u.test(v) && !/^(https?:|\/|#|data:|[a-z0-9_-]+$)/.test(v)) out.add(v); }
    else if (Array.isArray(v)) v.forEach(go);
    // `n` : nom d'un élément dans l'éditeur, jamais affiché au client.
    else if (v && typeof v === "object") for (const [k, y] of Object.entries(v)) if (k !== "n" && (!SKIP.has(k) || typeof y === "object")) go(y);
  };
  xs.forEach(go);
  return [...out];
}
