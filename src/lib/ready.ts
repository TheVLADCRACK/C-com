import { ICONS } from "@/components/ui/icon-paths";
import type { TNode } from "./tabula";

// Sections reliées aux vraies promotions et aux vrais avis de la boutique, et pages Contact complètes.
// Une section de promotion ou d'avis ne s'affiche en boutique que s'il y a quelque chose de vrai à montrer.

const section = (n: string, c: string, inner: TNode[], container = "tb-container"): TNode => ({ t: "box", c: `tb-section ${c}`.trim(), g: "section", n, k: [{ t: "box", c: container, n: "Contenu", k: inner }] });
const free = (k: TNode[], c = "tb-free"): TNode => ({ t: "box", c, n: "Contenu", k });
const promo = (show?: "count" | "code"): TNode => ({ t: "promo", n: "Promotion", o: show ? { show } : {} });
const shop = (x = "Voir les produits"): TNode => ({ t: "btn", c: "tb-btn", x, h: "/shop", n: "Bouton" });
const title = (x: string): TNode => ({ t: "h", c: "tb-h2", g: "h2", x, n: "Titre" });
const photo: TNode = { t: "img", c: "tb-media", s: "/tabula/placeholder.webp", a: "", n: "Image" };
const products = (count: number): TNode => ({ t: "products", n: "Produits", o: { count, cols: [4, 2, 2] } });

const say = (x: string, c = "tb-h4"): TNode => ({ t: "p", c, x, w: 1, n: "Message" });
const withIcon = (d: string, x: string): TNode => ({ t: "box", c: "tb-duo", n: "Icône et message", k: [{ t: "ico", c: "tb-icon", d, n: "Icône" }, say(x)] });
const band = (k: TNode[], c = "", o: TNode["o"] = {}): TNode => ({ t: "marquee", n: "Bannière défilante", c, o, ...(k.length && { k }) });
const strip = (c: string, ...k: TNode[]): TNode => ({ t: "box", c: `tb-section tb-strip ${c}`.trim(), g: "section", n: "Bannière défilante", k });
const promises = ["Paiement à la livraison", "Livraison à Douala et Yaoundé", "Une question ? Écrivez-nous sur WhatsApp"];

export type Ready = { id: string; cat: string; title: string; tags: string; tone: string; tree: TNode };
export const READY: Ready[] = [
  { id: "promo-chrono", cat: "shop-promo", title: "Promotion en cours et compte à rebours", tags: "chrono timer black friday fêtes noël soldes", tone: "light", tree: section("Promotion et compte à rebours", "", [free([promo(), shop()])]) },
  { id: "promo-chrono-sombre", cat: "shop-promo", title: "Compte à rebours centré, fond contrasté", tags: "chrono timer black friday nuit", tone: "dark", tree: section("Compte à rebours sombre", "tb-bg-contrast tb-center", [free([promo(), shop("En profiter")])]) },
  { id: "promo-chrono-photo", cat: "shop-promo", title: "Photo et compte à rebours", tags: "chrono timer fêtes noël saint-valentin", tone: "light", tree: section("Photo et compte à rebours", "tb-bg-surface", [{ t: "box", c: "tb-split", n: "Image et promotion", k: [{ t: "box", c: "tb-col", n: "Image", k: [photo] }, { t: "box", c: "tb-col", n: "Promotion", k: [promo(), shop()] }] }]) },
  { id: "promo-vente-flash", cat: "shop-promo", title: "Vente flash : chrono et produits", tags: "chrono timer flash produits", tone: "light", tree: section("Vente flash", "", [free([promo(), products(4)])]) },
  { id: "promo-bande", cat: "shop-promo", title: "Bande fine : temps restant", tags: "chrono timer bandeau bannière", tone: "accent", tree: section("Bande de compte à rebours", "tb-bg-accent tb-section-tight tb-center", [free([promo("count")])]) },
  { id: "promo-code", cat: "shop-promo", title: "Code promo à copier", tags: "coupon bienvenue réduction", tone: "light", tree: section("Code promo", "tb-bg-surface tb-center", [free([promo("code"), shop()])]) },
  { id: "defile-messages", cat: "bannieres", title: "Messages défilants, couleur principale", tags: "marquee bandeau annonce", tone: "accent", tree: strip("tb-bg-accent", band(promises.map((x) => say(x)), "tb-marquee-dot")) },
  { id: "defile-clair", cat: "bannieres", title: "Messages défilants, fond clair et filets", tags: "marquee bandeau annonce fin", tone: "light", tree: strip("tb-strip-line", band(promises.map((x) => say(x)), "tb-marquee-dot", { speed: "lent" })) },
  { id: "defile-icones", cat: "bannieres", title: "Icônes et messages défilants", tags: "marquee réassurance livraison paiement", tone: "light", tree: strip("tb-bg-surface", band([withIcon(ICONS.cash, promises[0]!), withIcon(ICONS.truck, promises[1]!), withIcon(ICONS.message, "Réponse sur WhatsApp")])) },
  { id: "defile-geant", cat: "bannieres", title: "Mots géants", tags: "marquee grand titre typographie", tone: "light", tree: strip("", band([say("Nouvelle collection", "tb-h2"), say("Découvrir la boutique", "tb-h2")], "tb-marquee-xl tb-marquee-dot", { speed: "lent" })) },
  { id: "defile-contour", cat: "bannieres", title: "Mots géants en contour, deux sens", tags: "marquee grand titre typographie contour", tone: "dark", tree: strip("tb-bg-contrast", band([say("Nouvelle collection", "tb-h2")], "tb-marquee-xl", { speed: "lent" }), band([say("Découvrir la boutique", "tb-h2")], "tb-marquee-xl tb-marquee-outline", { speed: "lent", reverse: true })) },
  { id: "defile-incline", cat: "bannieres", title: "Bande inclinée", tags: "marquee diagonale promo", tone: "accent", tree: strip("tb-strip-tilt", band([say("Nouveautés"), say("Meilleures ventes"), say("Idées cadeaux")], "tb-bg-accent tb-marquee-dot")) },
  { id: "defile-etiquettes", cat: "bannieres", title: "Étiquettes défilantes", tags: "marquee pastilles catégories", tone: "light", tree: strip("", band(["Maison", "Cuisine", "Salon", "Chambre", "Cadeaux"].map((x) => say(x)), "tb-marquee-pill")) },
  { id: "defile-produits", cat: "bannieres", title: "Photos de vos produits", tags: "marquee produits galerie", tone: "light", tree: strip("", band([], "", { feed: "products", speed: "lent" })) },
  { id: "defile-promotion", cat: "bannieres", title: "Promotion en cours, défilante", tags: "marquee promo code soldes black friday fêtes", tone: "dark", tree: strip("tb-bg-contrast", band([], "tb-marquee-dot", { feed: "promo" })) },
  { id: "defile-avis", cat: "bannieres", title: "Vrais avis défilants", tags: "marquee témoignages note", tone: "light", tree: strip("tb-bg-surface", band([], "", { feed: "reviews", speed: "lent" })) },
  { id: "avis-verifies", cat: "testimonials", title: "Vrais avis de vos clients", tags: "témoignages note vérifiés", tone: "light", tree: section("Avis clients", "", [free([title("Ce que disent nos clients"), { t: "reviews", n: "Avis clients", o: { count: 3, cols: [3, 2, 1] } }])]) },
  { id: "avis-verifies-gris", cat: "testimonials", title: "Vrais avis de vos clients, fond gris", tags: "témoignages note vérifiés", tone: "light", tree: section("Avis clients", "tb-bg-surface", [free([title("Ils ont commandé chez nous"), { t: "reviews", n: "Avis clients", o: { count: 6, cols: [3, 2, 1] } }])]) },
];

/** Pages Contact complètes : chacune contient un formulaire. La première section donne la vignette. */
export const CONTACT_MODELS: [string, string[]][] = [
  ["Coordonnées et formulaire", ["contacter-formulaire"]],
  ["Formulaire centré et horaires", ["contacter-centre", "coordonnees-horaires"]],
  ["Mosaïque : message, téléphone, boutique", ["joindre-bento", "joindre-bande-sombre"]],
  ["Photo et formulaire", ["joindre-photo-formulaire", "joindre-service-client"]],
  ["Formulaire et questions fréquentes", ["contacter-questions", "joindre-bande-sombre"]],
  ["Onglets : écrire, appeler, venir", ["joindre-onglets", "coordonnees-horaires"]],
  ["Question sur une commande", ["joindre-commande", "faq-deux-colonnes"]],
  ["Boutique physique et horaires", ["joindre-boutique-sombre", "coordonnees-formulaire"]],
  ["Plusieurs adresses", ["joindre-boutiques", "coordonnees-formulaire"]],
  ["Portrait du conseiller", ["joindre-conseiller", "coordonnees-formulaire"]],
  ["Trois façons de nous joindre", ["echange-canaux", "coordonnees-formulaire"]],
  ["Très grand titre", ["joindre-grand-email", "coordonnees-formulaire"]],
];
