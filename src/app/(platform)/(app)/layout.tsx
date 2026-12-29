import type { Place } from "@/components/platform/command-menu";
import { Sidebar } from "@/components/platform/sidebar";
import { ServiceWorker } from "@/components/platform/sw-register";
import { Topbar } from "@/components/platform/topbar";
import { type Area, AREAS, can } from "@/lib/access";
import { requireStaff } from "@/server/auth";
import { countErrors } from "@/server/console";
import { getMenuCounts, listStores } from "@/server/repo";

// Outil réservé à l'équipe : toujours rendu à la demande (session lue à chaque requête).
export const dynamic = "force-dynamic";

const STORE_PLACES: [Area, string, string][] = [["compta", "Tableau de bord", ""], ["commandes", "Commandes", "/commandes"], ["commandes", "Saisir une commande", "/commandes/nouvelle"], ["catalogue", "Produits", "/produits"], ["commandes", "Clients", "/clients"], ["compta", "Comptabilité", "/compta"], ["compta", "Achats et stock", "/achats"], ["site", "Éditeur de boutique", "/editeur"], ["reglages", "Paramètres de la boutique", "/parametres"]];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  const tech = can(user, "console");
  const [all, counts, errors] = await Promise.all([listStores(), getMenuCounts(), tech ? countErrors() : 0]);
  const stores = all.map(({ id, slug, name, logo, status }) => ({ slug, name, logo, status, areas: (Object.keys(AREAS) as Area[]).filter((a) => can(user, a, id)) })).filter((s) => s.areas.some((a) => a !== "console"));
  const places: Place[] = [
    ...(tech ? [["Paiements", "/paiements"], ["Surveillance", "/surveillance"], ["Journal", "/journal"], ["Créer une boutique", "/boutiques/nouvelle"]].map(([label, href]) => ({ label: label!, href: href!, group: "Console" })) : []),
    ...(user.owner ? [{ label: "Équipe et droits", href: "/equipe", group: "Console" }] : []),
    ...stores.flatMap((s) => STORE_PLACES.filter(([a]) => s.areas.includes(a)).map(([, label, p]) => ({ label, href: `/b/${s.slug}${p}`, group: s.name }))),
  ];
  return (
    <div className="nx-shell">
      <Sidebar stores={stores} pending={counts.pending} unread={counts.unread} errors={errors} access={{ owner: user.owner, console: tech }} user={{ name: user.name, role: user.owner ? "Propriétaire" : "Administrateur" }} />
      <div className="nx-main">
        <Topbar storeNames={Object.fromEntries(stores.map((s) => [s.slug, s.name]))} places={places} />
        <main className="nx-content">{children}</main>
        <ServiceWorker />
      </div>
    </div>
  );
}
