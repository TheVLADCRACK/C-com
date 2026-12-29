import { ICONS } from "@/components/ui/icon-paths";
import { at, edit, type TNode } from "./tabula";

const h = (x: string, g = "h2", c = "tb-h2"): TNode => ({ t: "h", c, x, w: 1, g, n: "Titre" });
const p = (x: string, c = "tb-text"): TNode => ({ t: "p", c, x, w: 1, n: "Texte" });
const btn: TNode = { t: "btn", c: "tb-btn", x: "Voir la boutique", h: "/shop", n: "Bouton" };
const pic = (): TNode => ({ t: "img", c: "tb-media", s: "", a: "", n: "Image" });
const icon = (): TNode => ({ t: "ico", c: "tb-icon", d: ICONS.sparkle, n: "Icône" });
const card = (): TNode => ({ t: "box", c: "tb-card tb-free", n: "Carte", k: [icon(), h("Titre de la carte", "h3", "tb-h4"), p("Une phrase courte.")] });
const cols = (n: 2 | 3 | 4, k: () => TNode): TNode => ({ t: "grid", c: `tb-grid-${n}`, n: `${n} colonnes`, k: Array.from({ length: n }, k) });
const question = (): TNode => ({ t: "item", c: "tb-faq-item", n: "Question", k: [{ t: "head", c: "tb-faq-head", k: [{ t: "p", c: "tb-faq-q", g: "span", x: "Votre question ?", w: 1, n: "Question" }, { t: "chev", c: "tb-faq-icon" }] }, { t: "body", c: "tb-faq-body", k: [p("La réponse, en une ou deux phrases.")] }] });

/** Éléments à poser librement dans n'importe quelle section. */
export const ELEMENTS: Record<string, { label: string; make: () => TNode }> = {
  titre: { label: "Titre", make: () => h("Votre titre") },
  texte: { label: "Texte", make: () => p("Votre texte.") },
  bouton: { label: "Bouton", make: () => ({ ...btn }) },
  image: { label: "Image", make: pic },
  icone: { label: "Icône", make: icon },
  trait: { label: "Séparateur", make: () => ({ t: "hr", c: "tb-divider", n: "Séparateur" }) },
  duo: { label: "Image et texte", make: () => ({ t: "box", c: "tb-split", n: "Image et texte", k: [{ t: "box", c: "tb-col", n: "Image", k: [pic()] }, { t: "box", c: "tb-col", n: "Texte", k: [h("Votre titre"), p("Votre texte."), { ...btn }] }] }) },
  colonnes2: { label: "2 colonnes", make: () => cols(2, () => ({ t: "box", c: "tb-free", n: "Colonne", k: [h("Votre titre", "h3", "tb-h3"), p("Votre texte.")] })) },
  cartes3: { label: "3 cartes", make: () => cols(3, card) },
  cartes4: { label: "4 cartes", make: () => cols(4, card) },
  galerie: { label: "Galerie", make: () => cols(3, pic) },
  questions: { label: "Questions", make: () => ({ t: "acc", c: "tb-faq", n: "Questions", k: [question(), question(), question()] }) },
  produits: { label: "Produits", make: () => ({ t: "products", n: "Produits", o: { count: 4, cols: [4, 2, 2] } }) },
  vedette: { label: "Produit vedette", make: () => ({ t: "product", n: "Produit vedette", o: {} }) },
  categories: { label: "Catégories", make: () => ({ t: "cats", n: "Catégories", o: { count: 4, cols: [4, 2, 2], ratio: "1/1" } }) },
  articles: { label: "Articles", make: () => ({ t: "posts", n: "Articles", o: { count: 3, cols: [3, 2, 1], ratio: "3/2" } }) },
  promotion: { label: "Promotion et compte à rebours", make: () => ({ t: "promo", n: "Promotion", o: {} }) },
  defilante: { label: "Bannière défilante", make: () => ({ t: "marquee", n: "Bannière défilante", o: {}, k: [p("Votre premier message", "tb-h4"), p("Votre deuxième message", "tb-h4")] }) },
  avis: { label: "Avis clients", make: () => ({ t: "reviews", n: "Avis clients", o: { count: 3, cols: [3, 2, 1] } }) },
  contact: { label: "Formulaire de contact", make: () => ({ t: "form", n: "Contact", o: { kind: "contact" } }) },
  inscription: { label: "Inscription", make: () => ({ t: "form", n: "Inscription", o: { kind: "newsletter" } }) },
};

/** Section vide : on y pose ses propres éléments. */
export const blankSection = (): TNode => ({ t: "box", c: "tb-section", g: "section", n: "Section libre", k: [{ t: "box", c: "tb-container", n: "Contenu", k: [{ t: "box", c: "tb-free", n: "Contenu", k: [h("Votre titre")] }] }] });

// Une grille ou un duo garde ses colonnes : l'élément suivant se pose après, jamais dans une colonne de plus.
const holds = (n?: TNode) => !!n && ["box", "body", "panel"].includes(n.t) && n.g !== "a" && !/\btb-split\b/.test(n.c ?? "");
/** Ajoute un élément dans le bloc visé, ou juste après l'élément visé. Renvoie l'arbre et le chemin du nouvel élément. */
export function addNode(root: TNode, path: string, node: TNode): { tree: TNode; path: string } {
  let into = path;
  if (!path) for (let n: TNode | undefined = root, i; n && (i = n.k?.findIndex((c) => /\btb-(container|free)\b/.test(c.c ?? "")) ?? -1) >= 0; n = n.k![i]) into = into ? `${into}.${i}` : String(i);
  // Un élément d'accordéon ou d'onglets reste à sa place : on remonte jusqu'à un bloc qui accepte n'importe quoi.
  let after = Infinity;
  while (into && !holds(at(root, into))) { const cut = into.lastIndexOf("."); after = Number(into.slice(cut + 1)) + 1; into = cut < 0 ? "" : into.slice(0, cut); }
  const size = at(root, into)?.k?.length ?? 0, index = Math.min(after, size);
  return { tree: edit(root, into, (x) => ({ ...x, k: [...(x.k ?? []).slice(0, index), node, ...(x.k ?? []).slice(index)] })), path: into ? `${into}.${index}` : String(index) };
}
/** Échange un élément avec son voisin. Renvoie null au bord. */
export function moveNode(root: TNode, path: string, by: 1 | -1): { tree: TNode; path: string } | null {
  const parts = path.split("."), i = Number(parts.pop()), parent = parts.join("."), k = at(root, parent)?.k ?? [], to = i + by;
  if (!path || to < 0 || to >= k.length) return null;
  return { tree: edit(root, parent, (x) => { const next = [...x.k!]; [next[i], next[to]] = [next[to]!, next[i]!]; return { ...x, k: next }; }), path: [...parts, to].join(".") };
}

/** Remplace la classe d'un groupe (fond, alignement, hauteur) sur un élément. */
export const swapClass = (c: string | undefined, group: readonly string[], next: string) => [...(c ?? "").split(" ").filter((x) => x && !group.includes(x)), next].filter(Boolean).join(" ");
export const GROUNDS = [["", "Fond de la page"], ["tb-bg-surface", "Gris doux"], ["tb-bg-contrast", "Sombre"], ["tb-bg-accent", "Couleur principale"]] as const;
