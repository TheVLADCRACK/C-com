import type { StoreTheme } from "./types";

/** Élément d'une section Tabula : le contenu est modifiable, le style vient des classes compilées. */
export type TNode = {
  t: "box" | "grid" | "p" | "h" | "btn" | "img" | "ico" | "hr" | "form" | "products" | "product" | "cats" | "posts" | "promo" | "reviews" | "marquee" | "acc" | "item" | "head" | "chev" | "body" | "tabs" | "menu" | "tab" | "panels" | "panel";
  /** Classes CSS, balise HTML, nom affiché dans l'éditeur, ancre. */
  c?: string; g?: string; n?: string; i?: string;
  /** Texte, lien, image, texte alternatif, tracé d'icône (`f` : plein). */
  x?: string; h?: string; s?: string; a?: string; d?: string; f?: 1;
  /** Texte d'exemple à remplacer ou à confirmer avant la mise en ligne. */
  w?: 1;
  off?: 1;
  o?: { kind?: "contact" | "newsletter"; promo?: string; show?: "count" | "code"; feed?: "products" | "promo" | "reviews"; speed?: "lent" | "normal" | "rapide"; count?: number; cols?: number[]; carousel?: boolean; source?: string; filters?: boolean; reverse?: boolean; slug?: string; category?: string; style?: "simple" | "card" | "overlay" | "row" | "photo" | "list"; ratio?: string; more?: boolean; sort?: boolean; total?: boolean; excerpt?: boolean };
  k?: TNode[];
};
export type TabulaBlock = { tree: TNode; css: string };

/** Parcourt les éléments visibles, avec leur chemin (indices séparés par des points). */
export function* walk(n: TNode, path = ""): Generator<[TNode, string]> {
  if (n.off) return;
  yield [n, path];
  for (const [i, c] of (n.k ?? []).entries()) yield* walk(c, path ? `${path}.${i}` : String(i));
}
export const at = (n: TNode, path: string): TNode | undefined => (path ? path.split(".").reduce<TNode | undefined>((x, i) => x?.k?.[Number(i)], n) : n);

/** Copie l'arbre en remplaçant l'élément visé ; `null` le supprime. */
export function edit(n: TNode, path: string, fn: (x: TNode) => TNode | null): TNode {
  if (!path) return fn(n) ?? n;
  const [i, ...rest] = path.split(".");
  return { ...n, k: (n.k ?? []).flatMap((c, j) => (j !== Number(i) ? [c] : rest.length ? [edit(c, rest.join("."), fn)] : (fn(c) ?? []))) };
}
/** Duplique un élément juste après lui-même. */
export function duplicate(n: TNode, path: string): TNode {
  const parts = path.split("."), i = Number(parts.pop());
  return edit(n, parts.join("."), (p) => ({ ...p, k: (p.k ?? []).flatMap((c, j) => (j === i ? [c, structuredClone(c)] : [c])) }));
}

/** {titre} {categorie} {prix} : remplacés par ceux du produit, de la catégorie ou de l'article affiché. */
export const fill = (x: string, tokens: Record<string, string> = {}) => x.replace(/\{(titre|categorie|prix)\}/g, (m, k: string) => tokens[k] ?? m);

export const toReview = (n: TNode) => [...walk(n)].filter(([x]) => x.w);

/** Remplace les coordonnées d'exemple par celles de la boutique (à l'insertion d'une section). */
export function personalize(n: TNode, s: { name: string; phone: string; email: string; hours: string }): TNode {
  const swap = (x: string) => (/^0\d( \d\d){4}$/.test(x) && s.phone ? s.phone : /@exemple\.fr/.test(x) && s.email ? s.email : /^(du )?lun/i.test(x) && s.hours ? s.hours : null);
  // Prix d'exemple en euros : même texte en francs CFA, toujours à confirmer.
  const cfa = n.x && /\d\s?€/.test(n.x) ? n.x.replace(/\d[\d\s,.]*€/g, "00 000 FCFA") : null;
  const x = n.x === undefined ? null : swap(n.x);
  const { w, ...rest } = n;
  return { ...(x ? rest : { ...rest, ...(w && { w }) }), ...(x && { x }), ...(cfa && { x: cfa, w: 1 as const }), ...(n.k && { k: n.k.map((c) => personalize(c, s)) }) };
}

/* ───────────── Couleurs ───────────── */

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number) => `#${rgb(a).map((x, i) => Math.round(x + (rgb(b)[i]! - x) * t).toString(16).padStart(2, "0")).join("")}`;
const lum = (h: string) => rgb(h).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i]!, 0);
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const isDark = (h: string) => lum(h) < 0.2;
const inkOn = (bg: string) => (contrast("#ffffff", bg) >= 4.5 || contrast("#ffffff", bg) > contrast("#141414", bg) ? "#ffffff" : "#141414");
/** Rapproche une couleur du noir ou du blanc jusqu'à ce qu'elle se lise sur ce fond. */
export function readable(c: string, bg: string, min = 4.5) {
  let out = c;
  for (let t = 0.05; t <= 1 && contrast(out, bg) < min; t += 0.05) out = mix(c, isDark(bg) ? "#ffffff" : "#000000", t);
  return out;
}

export type StyleMode = "light" | "contraste" | "sombre";
export const PALETTES: { id: string; label: string; accent: string; accent2: string; paper?: string }[] = [
  { id: "encre", label: "Encre", accent: "#171717", accent2: "#6b6b70" },
  { id: "porcelaine", label: "Porcelaine", accent: "#2a2a30", accent2: "#8a828a", paper: "#f6f3f5" },
  { id: "lin", label: "Lin", accent: "#2a2420", accent2: "#8b6a4f", paper: "#f6f2eb" },
  { id: "or", label: "Or", accent: "#b8975a", accent2: "#e0cda0" },
  { id: "caramel", label: "Caramel", accent: "#8a5a3a", accent2: "#c29c78", paper: "#faf6f0" },
  { id: "terracotta", label: "Terracotta", accent: "#9c5336", accent2: "#d0a188", paper: "#faf5f1" },
  { id: "olive", label: "Olive", accent: "#4f5b2a", accent2: "#8e9a63", paper: "#f3f4ec" },
  { id: "sauge", label: "Sauge", accent: "#3f6353", accent2: "#93aea1", paper: "#f1f4f1" },
  { id: "foret", label: "Forêt", accent: "#24473b", accent2: "#6f9484" },
  { id: "marine", label: "Marine", accent: "#22314d", accent2: "#7f91ae", paper: "#f5f6f8" },
  { id: "ardoise", label: "Ardoise", accent: "#434c57", accent2: "#98a3ae", paper: "#f4f5f6" },
  { id: "poudre", label: "Poudré", accent: "#84495a", accent2: "#cfa3ad", paper: "#faf4f3" },
  { id: "bordeaux", label: "Bordeaux", accent: "#5f2430", accent2: "#b38790", paper: "#f9f5f4" },
  { id: "aubergine", label: "Aubergine", accent: "#4a3450", accent2: "#a491aa", paper: "#f7f4f7" },
];

/** Thème complet à partir d'une palette et d'une ambiance. */
export function buildTheme(p: { accent: string; accent2: string; paper?: string }, mode: StyleMode, radius: "aucun" | "doux" | "rond", typo: Typo): StoreTheme {
  const dark = mode === "sombre", bg = dark ? "#121212" : (p.paper ?? "#ffffff"), ink = dark ? "#f2f2f0" : "#121214";
  return {
    colors: { ink, bg, accent: p.accent, accentDeep: readable(p.accent, bg), accentSoft: p.accent2, night: dark ? "#1c1c1c" : p.paper ? mix("#0b0b0d", p.paper, 0.06) : "#141414", onNight: "#f5f5f3" },
    headingFont: typo === "editorial" ? "serif" : "sans", style: { mode, radius, typo },
  };
}

const RADII = { aucun: [0, 0, 0, 0, 0, 0], doux: [8, 8, 12, 16, 20, 999], rond: [999, 14, 22, 28, 36, 999] };
/** Typographies de Tabula réalisables avec les polices livrées dans src/app/fonts. */
const TYPO = {
  geometrique: { scale: 0.9, weight: 600, weight_s: 600, ls_xl: "-0.04em", ls_l: "-0.03em", ls_m: "-0.015em", lh_xl: 1.02, lh_l: 1.08, case: "none" },
  moderne: { scale: 0.95, weight: 500, weight_s: 500, ls_xl: "-0.035em", ls_l: "-0.028em", ls_m: "-0.012em", lh_xl: 1.02, lh_l: 1.08, case: "none" },
  epure: { scale: 0.96, weight: 400, weight_s: 500, ls_xl: "-0.042em", ls_l: "-0.032em", ls_m: "-0.014em", lh_xl: 1, lh_l: 1.06, case: "none" },
  affiche: { scale: 0.86, weight: 700, weight_s: 600, ls_xl: "-0.03em", ls_l: "-0.02em", ls_m: "0em", lh_xl: 0.98, lh_l: 1.02, case: "uppercase" },
  editorial: { scale: 1.06, weight: 400, weight_s: 400, ls_xl: "-0.025em", ls_l: "-0.02em", ls_m: "-0.005em", lh_xl: 1, lh_l: 1.05, case: "none" },
};
export type Typo = keyof typeof TYPO;
export const typoOf = (t: StoreTheme): Typo => t.style?.typo ?? (t.headingFont === "serif" ? "editorial" : "geometrique");

/** Variables CSS d'une boutique : couleurs du socle (--c-*) et charte des sections (--tb-*). */
export function themeVars(theme: StoreTheme): Record<string, string | number> {
  const c = theme.colors, { mode, radius } = theme.style ?? { mode: "contraste", radius: "rond" }, dark = isDark(c.bg);
  const surface = dark ? mix(c.bg, "#ffffff", 0.035) : mix(c.bg, c.ink, 0.045), card = mix(c.bg, "#ffffff", dark ? 0.075 : 0.7);
  const light = mode === "light", night = light ? surface : c.night, onNight = light ? c.ink : c.onNight;
  const onDark = light ? c.accent : contrast(c.accent, night) >= 2.4 ? c.accent : lum(c.accent) < 0.025 ? "#ffffff" : mix(c.accent, "#ffffff", 0.6);
  const hover = (h: string) => (lum(h) < 0.08 ? mix(h, "#ffffff", 0.16) : mix(h, "#000000", 0.1));
  const line = dark ? "rgba(255,255,255,.12)" : `color-mix(in srgb,${c.ink} 11%,transparent)`;
  const accentText = readable(c.accent, surface), darkText = light ? accentText : readable(onDark, night), soft = mix(c.accent, c.bg, 0.88);
  const t = TYPO[typoOf(theme)], r = RADII[radius];
  const heading = theme.headingFont === "serif" ? "var(--font-serif),Georgia,serif" : "var(--font-sans),sans-serif";
  const tb: Record<string, string | number> = {
    bg: c.bg, surface, card, line, ink: c.ink, accent: c.accent, "accent-2": c.accentSoft, "accent-hover": hover(c.accent), "accent-ink": inkOn(c.accent), "accent-soft": soft, "accent-2-soft": soft,
    "accent-text": accentText, "accent-2-text": readable(c.accentSoft, surface), glow: "transparent", contrast: night, "contrast-2": night, "contrast-card": light ? card : mix(night, "#ffffff", 0.06), "on-contrast": onNight,
    "accent-dark": onDark, "accent-dark-hover": hover(onDark), "accent-dark-ink": inkOn(onDark), "accent-dark-text": darkText, "contrast-line": light ? line : "rgba(255,255,255,.14)", "glass-dark": light ? "rgba(255,255,255,.74)" : "rgba(12,12,14,.44)",
    "on-photo": "#ffffff", veil: "rgba(0,0,0,.6)", "veil-mid": "rgba(0,0,0,.42)", "veil-soft": "rgba(0,0,0,.2)",
    "font-heading": heading, "font-body": "var(--font-sans),sans-serif", "font-label": "var(--font-sans),sans-serif",
    "h-scale": t.scale, "h-weight": t.weight, "h-weight-s": t.weight_s, "h-ls-xl": t.ls_xl, "h-ls-l": t.ls_l, "h-ls-m": t.ls_m, "h-lh-xl": t.lh_xl, "h-lh-l": t.lh_l, "h-case": t.case,
    "n-size": `calc(clamp(2.4rem,1.8rem + 2.2vw,3.9rem)*${t.scale})`, "n-size-m": `${2 * t.scale}rem`, "p-size": `calc(clamp(2.3rem,1.9rem + 1.5vw,3.3rem)*${t.scale})`,
    ...Object.fromEntries(["btn", "sm", "md", "lg", "xl", "pill"].map((k, i) => [`r-${k}`, `${r[i]}px`])),
  };
  return {
    "--c-ink": c.ink, "--c-bg": c.bg, "--c-accent": c.accent, "--c-accent-deep": c.accentDeep, "--c-accent-soft": c.accentSoft, "--c-night": c.night, "--c-on-night": c.onNight,
    ...Object.fromEntries(Object.entries(tb).map(([k, v]) => [`--tb-${k}`, v])),
  };
}
