import { cache, Suspense } from "react";
import type { Place } from "@/components/platform/command-menu";
import { InstallApp } from "@/components/platform/install";
import { Sidebar } from "@/components/platform/sidebar";
import { Topbar } from "@/components/platform/topbar";
import { type Area, AREAS, can } from "@/lib/access";
import { requireStaff } from "@/server/auth";
import { countErrors } from "@/server/console";
import { getMenuCounts, listStores } from "@/server/repo";

// Outil réservé à l'équipe : toujours rendu à la demande (session lue à chaque requête).
export const dynamic = "force-dynamic";

const STORE_PLACES: [Area, string, string][] = [["compta", "Tableau de bord", ""], ["commandes", "Commandes", "/commandes"], ["commandes", "Saisir une commande", "/commandes/nouvelle"], ["catalogue", "Produits", "/produits"], ["commandes", "Clients", "/clients"], ["compta", "Comptabilité", "/compta"], ["compta", "Achats et stock", "/achats"], ["site", "Éditeur de boutique", "/editeur"], ["reglages", "Paramètres de la boutique", "/parametres"]];

/** Menus et compteurs, lus une fois pour la colonne et la barre du haut. */
const loadMenus = cache(async () => {
  const user = await requireStaff();
  const tech = can(user, "console");
  const [all, counts, errors] = await Promise.all([listStores(), getMenuCounts(), tech ? countErrors() : 0]);
  const stores = all.map(({ id, slug, name, logo, status }) => ({ slug, name, logo, status, areas: (Object.keys(AREAS) as Area[]).filter((a) => can(user, a, id)) })).filter((s) => s.areas.some((a) => a !== "console"));
  const places: Place[] = [
    ...(tech ? [["Paiements", "/paiements"], ["Surveillance", "/surveillance"], ["Journal", "/journal"], ["Créer une boutique", "/boutiques/nouvelle"]].map(([label, href]) => ({ label: label!, href: href!, group: "Console" })) : []),
    ...(user.owner ? [{ label: "Équipe et droits", href: "/equipe", group: "Console" }] : []),
    ...stores.flatMap((s) => STORE_PLACES.filter(([a]) => s.areas.includes(a)).map(([, label, p]) => ({ label, href: `/b/${s.slug}${p}`, group: s.name }))),
  ];
  return { user, tech, stores, places, counts, errors };
});

async function Side() {
  const { user, tech, stores, counts, errors } = await loadMenus();
  return <Sidebar stores={stores} pending={counts.pending} unread={counts.unread} errors={errors} access={{ owner: user.owner, console: tech }} user={{ name: user.name, role: user.owner ? "Propriétaire" : "Administrateur" }} />;
}
async function Top() {
  const { stores, places } = await loadMenus();
  return <Topbar storeNames={Object.fromEntries(stores.map((s) => [s.slug, s.name]))} places={places} />;
}

/** Le cadre s'affiche tout de suite ; menus et page arrivent dès que la base répond. Chaque page vérifie elle-même la session et les droits. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="nx-shell">
      <Suspense fallback={<aside className="nx-side"><div className="nx-brand"><img src="/logo.svg" alt="" /><span>C-com</span></div><div className="nx-skel nx-side-wait" /></aside>}><Side /></Suspense>
      <div className="nx-main">
        <Suspense fallback={<header className="nx-top"><div className="nx-skel" style={{ width: 180, height: 16, margin: "10px 0" }} /></header>}><Top /></Suspense>
        <main className="nx-content"><InstallApp />{children}</main>
      </div>
    </div>
  );
}
