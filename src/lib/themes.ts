import { buildTheme, PALETTES, type StyleMode, type Typo } from "./tabula";
import type { ShopStyle, StoreTheme } from "./types";

/** Un thème : une charte (couleurs, titres, angles, en-tête, cartes) et une page d'accueil composée de sections Tabula. */
export type Theme = { id: string; label: string; detail: string; palette: string; mode: StyleMode; radius: "aucun" | "doux" | "rond"; typo: Typo; header: "plein" | "transparent"; card: NonNullable<ShopStyle["card"]>; home: string[] };

export const THEMES: Theme[] = [
  { id: "atelier", label: "Atelier", detail: "Fait main, déco, cadeaux", palette: "lin", mode: "light", radius: "doux", typo: "editorial", header: "plein", card: "simple",
    home: ["shop-hero-editorial", "shop-cats-photos", "shop-prod-nouveautes", "maison-atelier", "shop-vedette-gris", "journal-dynamique", "shop-news-centre"] },
  { id: "quotidien", label: "Quotidien", detail: "Catalogue varié, prise en main immédiate", palette: "encre", mode: "contraste", radius: "doux", typo: "moderne", header: "plein", card: "simple",
    home: ["shop-hero-split", "garantie-pictos", "shop-cats-cartes", "shop-prod-filtres", "maison-presentation", "shop-prod-sombre", "faq-deux-colonnes", "shop-news-photo"] },
  { id: "panorama", label: "Panorama", detail: "Une grande photo, en-tête posé dessus", palette: "sauge", mode: "contraste", radius: "aucun", typo: "epure", header: "transparent", card: "overlay",
    home: ["shop-hero-plein", "shop-prod-grille-overlay", "shop-cats-duo", "recit-grande-photo", "rayon-carrousel-lien", "ambiance-bande", "carnet-recents", "inscription-geant"] },
  { id: "nuit", label: "Nuit", detail: "Tech, audio, objets précieux", palette: "or", mode: "sombre", radius: "rond", typo: "geometrique", header: "plein", card: "card",
    home: ["shop-hero-sombre", "shop-prod-carrousel", "benefice-photo-specs", "shop-cats-sombre", "shop-vedette-details", "aide-sombre", "inscription-sombre"] },
  { id: "unique", label: "Produit unique", detail: "Un seul produit à raconter", palette: "terracotta", mode: "contraste", radius: "rond", typo: "geometrique", header: "plein", card: "simple",
    home: ["shop-vedette-details", "benefice-photo-points", "rayon-raison-photo", "rayon-raison-photo-droite", "shop-engage-etapes", "comparatif-nous-eux", "faq-deux-colonnes", "shop-news-centre"] },
  { id: "rayons", label: "Rayons", detail: "Beaucoup de catégories et de produits", palette: "marine", mode: "contraste", radius: "doux", typo: "moderne", header: "plein", card: "card",
    home: ["shop-hero-categories", "shop-prod-promos", "shop-catalogue", "shop-cats-bandeau", "rayon-liste-deux", "garantie-pictos", "aide-essentiel"] },
  { id: "signature", label: "Signature", detail: "La marque en très grand", palette: "bordeaux", mode: "light", radius: "aucun", typo: "affiche", header: "plein", card: "simple",
    home: ["shop-hero-marque", "rayon-trois-grands", "maison-manifeste", "collection-index", "shop-look-mosaique", "rayon-titre-geant", "inscription-geant"] },
  { id: "douceur", label: "Douceur", detail: "Beauté, bien-être, enfants", palette: "poudre", mode: "light", radius: "rond", typo: "editorial", header: "plein", card: "simple",
    home: ["shop-hero-mosaique", "collection-arches", "rayon-nouveautes-centre", "etape-photos-numeros", "shop-vedette-simple", "maison-deux-photos", "shop-faq", "inscription-carte-photo"] },
];

/** Applique la charte d'un thème ; garde l'annonce et le menu déjà réglés. */
export const applyTheme = (t: Theme, shop: ShopStyle = {}): StoreTheme => ({
  ...buildTheme(PALETTES.find((p) => p.id === t.palette)!, t.mode, t.radius, t.typo),
  shop: { ...shop, look: "tabula", header: t.header, card: t.card },
});
