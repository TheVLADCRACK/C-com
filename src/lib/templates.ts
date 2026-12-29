import type { ProductPage, Section } from "./types";

/**
 * Pages fixes d'une boutique, composées comme les autres. Leur contenu fonctionnel (achat, panier, commande…) est
 * découpé en éléments que l'éditeur place parmi les sections Tabula. Enregistrées dans `ecom.pages` sous une adresse
 * en « _ », qu'aucune page du commerçant ne peut prendre. `main` : élément sans lequel la page ne marche plus.
 */
export type Template = { label: string; parts: Record<string, string>; main?: string };
export const TEMPLATES: Record<string, Template> = {
  _produit: { label: "Fiche produit", main: "achat", parts: { achat: "Photos, prix et achat", benefits: "Pourquoi ce produit", blocks: "Textes du produit", howto: "Comment ça marche", reviews: "Avis clients", faq: "Questions du produit", related: "Produits similaires" } },
  _shop: { label: "Boutique et catégories", main: "page", parts: { page: "Filtres et produits", recommandations: "Recommandations", inscription: "Inscription WhatsApp" } },
  _panier: { label: "Panier", main: "page", parts: { page: "Articles du panier" } },
  _commande: { label: "Commande", main: "page", parts: { page: "Formulaire de commande" } },
  _confirmation: { label: "Merci (après commande)", main: "page", parts: { page: "Confirmation et bordereau" } },
  _suivi: { label: "Suivi de commande", main: "page", parts: { page: "Recherche de commande" } },
  _recherche: { label: "Recherche", main: "page", parts: { page: "Champ et résultats" } },
  _blog: { label: "Blog", parts: { page: "Liste des articles" } },
  _article: { label: "Article", main: "page", parts: { page: "Texte de l'article", produits: "Produits cités" } },
  _contact: { label: "Contact", parts: { page: "Formulaire de contact" } },
  _introuvable: { label: "Page introuvable (404)", parts: { page: "Message et retour" } },
};
export const isTemplate = (slug: string) => Object.hasOwn(TEMPLATES, slug);

export const part = (key: string): Section => ({ id: key, type: "core", enabled: true, part: key });
/** Page telle qu'elle est avant toute composition. L'ordre de la fiche produit vient de son ancien modèle. */
export const defaultSections = (slug: string, p?: ProductPage): Section[] =>
  slug === "_produit" && p ? [part("achat"), ...p.sections.filter((s) => s.key !== "assure").map((s) => ({ ...part(s.key), enabled: s.enabled }))] : Object.keys(TEMPLATES[slug]?.parts ?? {}).map(part);

/** Éléments posés sur la mauvaise page, en double, ou principal absent : message pour l'éditeur, sinon null. */
export function templateError(slug: string, sections: Section[]): string | null {
  const t = TEMPLATES[slug], cores = sections.filter((s) => s.type === "core"), keys = cores.map((s) => s.part);
  if (keys.some((k) => !t || !Object.hasOwn(t.parts, k)) || new Set(keys).size !== keys.length) return "Un élément de page est en double ou n'a pas sa place ici.";
  if (t?.main && !cores.some((s) => s.part === t.main && s.enabled)) return `« ${t.parts[t.main]} » est indispensable à cette page.`;
  return null;
}
