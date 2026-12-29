// Droits de l'équipe. Le propriétaire (ADMIN_EMAILS) a tout ; chaque autre membre reçoit de lui des zones et des boutiques.

export const AREAS = {
  commandes: { label: "Commandes et clients", detail: "Commandes, paniers, clients, messages, avis" },
  catalogue: { label: "Produits", detail: "Fiches, prix, catégories, images, promotions" },
  compta: { label: "Comptabilité et stock", detail: "Tableau de bord, achats, dépenses, campagnes, paiements reçus" },
  site: { label: "Site", detail: "Éditeur, pages, articles" },
  reglages: { label: "Réglages de boutique", detail: "Paramètres, livraison, pixels, journal" },
  console: { label: "Console technique", detail: "Surveillance, erreurs, prestataires de paiement, création de boutiques" },
} as const;
export type Area = keyof typeof AREAS;
export const isArea = (x: string): x is Area => Object.hasOwn(AREAS, x);

/** Zone exigée par chaque permission. Une permission absente de cette table est refusée. */
export const PERMISSIONS = {
  "orders.update": "commandes", "orders.settle": "commandes", "messages.update": "commandes", "reviews.write": "commandes",
  "catalog.update": "catalogue", "promotions.write": "catalogue", "books.write": "compta", "content.publish": "site",
  "settings.update": "reglages", "delivery.update": "reglages", "stores.create": "console", "console.manage": "console",
} as const satisfies Record<string, Area>;
export type Permission = keyof typeof PERMISSIONS | "media.upload";

export type Access = { owner: boolean; areas: Area[]; storeIds: string[] | null };

/** `storeId` absent : la zone suffit (console). Boutiques à null : toutes. */
export function can(a: Access, area: Area, storeId?: string): boolean {
  return a.owner || (a.areas.includes(area) && (!storeId || a.storeIds === null || a.storeIds.includes(storeId)));
}
export const allowed = (a: Access, p: Permission, storeId?: string): boolean =>
  p === "media.upload" ? (["catalogue", "site", "reglages", "commandes"] as const).some((x) => can(a, x, storeId)) : can(a, PERMISSIONS[p], storeId);

/** Adresse d'entrée d'un membre dans une boutique : la première zone qu'il peut ouvrir. */
export const ENTRY: [Area, string][] = [["compta", ""], ["commandes", "/commandes"], ["catalogue", "/produits"], ["site", "/editeur"], ["reglages", "/parametres"]];
export const entry = (a: Access, storeId: string) => ENTRY.find(([area]) => can(a, area, storeId))?.[1] ?? null;
