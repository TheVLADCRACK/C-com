import { type Promo, promoState } from "./promo";

export type PopupKind = "bienvenue" | "code" | "contact" | "annonce" | "rebours";
export type PopupPage = "toutes" | "accueil" | "shop" | "produit";
export type Popup = {
  id: string; kind: PopupKind; name: string; active: boolean; promotionId: string | null; page: PopupPage; delay: number;
  title: string; message: string; image: string; button: string; href: string; ask: "whatsapp" | "email" | "deux"; askName: boolean;
};
export const POPUPS: Record<PopupKind, { label: string; detail: string; start: Partial<Popup> }> = {
  bienvenue: { label: "Bienvenue", detail: "Un mot d'accueil et un bouton.", start: { title: "Bienvenue", message: "Commandez en ligne, payez à la livraison.", button: "Voir la boutique", delay: 4, page: "accueil" } },
  code: { label: "Code promo", detail: "Montre un de vos codes, avec un bouton pour le copier.", start: { title: "Un cadeau pour vous", message: "Copiez ce code et utilisez-le au moment de commander.", button: "Voir les produits" } },
  contact: { label: "Email ou WhatsApp", detail: "Recueille un contact, et offre un code si vous voulez.", start: { title: "Restons en contact", message: "Recevez nos nouveautés en premier.", button: "Je m'inscris", delay: 12 } },
  annonce: { label: "Annonce avec image", detail: "Nouveauté, événement, fermeture.", start: { title: "Nouveauté", button: "Découvrir" } },
  rebours: { label: "Compte à rebours", detail: "Le temps réel restant d'une promotion.", start: { title: "Ça se termine bientôt", button: "J'en profite" } },
};
/** Ces modèles n'ont de sens qu'avec une promotion en cours : sans elle, la fenêtre ne s'ouvre pas. */
export const needsPromo = (k: PopupKind) => k === "code" || k === "rebours";

const where = (path: string): PopupPage | "autre" | "achat" => (/^\/(commande|panier|suivi-commande|avis)(\/|$)/.test(path) ? "achat" : path === "/" || path === "" ? "accueil" : /^\/shop/.test(path) ? "shop" : /^\/produits\//.test(path) ? "produit" : "autre");
/** Fenêtre à ouvrir sur cette page : jamais pendant un achat, jamais pour une promotion terminée. `path` sans le préfixe de la boutique. */
export function pickPopup(list: Popup[], promos: Promo[], path: string, now: number, seen: (id: string) => boolean): { popup: Popup; promo?: Promo } | null {
  const page = where(path);
  if (page === "achat") return null;
  for (const popup of list) {
    if (popup.page !== "toutes" && popup.page !== page) continue;
    if (seen(popup.id)) continue;
    const promo = popup.promotionId ? promos.find((p) => p.id === popup.promotionId && promoState(p, now) === "live") : undefined;
    if (needsPromo(popup.kind) && !promo) continue;
    if (popup.kind === "code" && !promo!.code) continue;
    if (popup.kind === "rebours" && !promo!.endsAt) continue;
    return { popup, promo };
  }
  return null;
}
