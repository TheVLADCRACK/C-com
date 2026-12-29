import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { type TabulaBlock, type TNode, walk } from "@/lib/tabula";
import type { Section } from "@/lib/types";

export type LibraryEntry = { id: string; cat: string; title: string; tags: string; tone: string; level: string; header?: string };
type Rule = { desktop: string; tablet: string; mobile: string };
type Library = { cats: [string, string][]; index: LibraryEntry[]; pages: Record<string, string[]>; classes: [string, Rule][]; blocks: Record<string, TabulaBlock> };

let cached: Promise<Library> | undefined;
/** Bibliothèque compilée (scripts/tabula-build.mjs), lue une fois par processus. */
export const library = () => (cached ??= readFile(path.join(process.cwd(), "src/tabula/library.json"), "utf8").then((s) => JSON.parse(s) as Library));

/** Classes posées par le rendu des promotions et des avis, absentes de l'arbre. */
const LIVE = ["tb-label", "tb-h2", "tb-h4", "tb-text", "tb-card"];
const classesOf = (n: TNode, out: Set<string>) => {
  n.c?.split(" ").forEach((c) => out.add(c));
  n.k?.forEach((k) => classesOf(k, out));
};
const join = (rules: Rule[]) => {
  const part = (b: keyof Rule) => rules.map((r) => r[b]).join("");
  return `${part("desktop")}@media(max-width:1024px){${part("tablet")}}@media(max-width:767px){${part("mobile")}}`;
};

/** CSS strictement nécessaire à ces sections : classes de la charte utilisées, puis styles propres à chaque section. */
export async function tabulaCss(sections: Section[], all = false): Promise<string> {
  const used = new Set(["tb-btn", "tb-h2", "tb-text"]), ids = new Set<string>();
  for (const s of sections) if (s.type === "tabula" && s.enabled) { classesOf(s.tree, used); ids.add(s.block); for (const [n] of walk(s.tree)) if (n.t === "promo" || n.t === "reviews" || n.o?.feed) LIVE.forEach((c) => used.add(c)); }
  if (!ids.size && !all) return "";
  const { classes, blocks } = await library();
  return join(classes.filter(([k]) => all || used.has(k)).map(([, r]) => r)) + [...ids].map((id) => blocks[id]?.css ?? "").join("");
}
