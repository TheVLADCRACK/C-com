import "server-only";
import { EN } from "@/lib/en";
import { textsIn } from "@/lib/i18n";
import type { Page, Product, Section } from "@/lib/types";
import { getTranslations } from "./repo";

export const productTexts = (p: Product) => textsIn(p.name, p.short, p.tag, p.variants.filter((v) => v.title !== "Standard").map((v) => v.title), p.body, p.specs.map((s) => [s.label, s.value]), p.seoTitle, p.seoDescription);
export const sectionTexts = (list: Section[]) => textsIn(list.filter((s) => s.enabled).map((s) => (s.type === "tabula" ? s.tree : s)));
export const pageTexts = (p: Pick<Page, "title" | "bodyMd" | "sections">) => [...new Set([...textsIn(p.title), ...(p.sections.length ? sectionTexts(p.sections) : textsIn(p.bodyMd))])];

/** Chaque texte avec sa traduction. Ceux de l'interface, déjà traduits par C-com, ne sont pas redemandés. */
export async function withEnglish(storeId: string, texts: string[]): Promise<{ fr: string; en: string }[]> {
  const saved = await getTranslations(storeId);
  return texts.filter((fr) => Object.hasOwn(saved, fr) || !Object.hasOwn(EN, fr)).map((fr) => ({ fr, en: saved[fr] ?? "" }));
}
