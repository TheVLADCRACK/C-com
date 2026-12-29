import { cookies } from "next/headers";
import { ThemeChoice } from "@/components/platform/theme-toggle";
import { Icon } from "@/components/ui/icons";
import { AREAS } from "@/lib/access";
import { env } from "@/lib/env";
import { rootDomain } from "@/lib/site";
import { requireStaff } from "@/server/auth";
import { signOutEverywhereAction } from "@/server/auth-actions";

export const metadata = { title: "Paramètres" };

export default async function Settings() {
  const me = await requireStaff(), theme = (await cookies()).get("nx-theme")?.value;
  return (
    <>
      <div className="nx-head"><div><h1>Paramètres</h1><p>Votre compte et la configuration de l'application.</p></div></div>
      <div className="nx-grid half">
        <section className="nx-panel">
          <header><span className="nx-label">Mon compte</span></header>
          <div className="nx-card nx-grid">
            <dl className="nx-dl">
              <dt>Nom</dt><dd>{me.name}</dd>
              <dt>Email</dt><dd style={{ overflowWrap: "anywhere" }}>{me.email}</dd>
              <dt>Droits</dt><dd>{me.owner ? "Propriétaire : tous les droits" : me.areas.map((a) => AREAS[a].label).join(", ") || "Aucun droit pour l'instant"}</dd>
            </dl>
            <p style={{ color: "var(--nx-muted)" }}>La session reste ouverte sur chaque appareil. En cas de perte d'un téléphone, déconnectez tous les appareils.</p>
            <form action={signOutEverywhereAction}><button className="nx-btn danger" type="submit"><Icon name="logout" size={16} /> Déconnecter tous les appareils</button></form>
          </div>
        </section>
        <section className="nx-panel">
          <header><span className="nx-label">Apparence</span></header>
          <div className="nx-card nx-grid">
            <ThemeChoice key={theme} initial={theme === "clair" || theme === "sombre" ? theme : undefined} />
            <p style={{ color: "var(--nx-muted)" }}>Ce choix concerne l'outil, sur cet appareil. Les couleurs d'une boutique se règlent dans son éditeur.</p>
          </div>
        </section>
        <section className="nx-panel">
          <header><span className="nx-label">Application</span></header>
          <div className="nx-card nx-grid">
            <dl className="nx-dl">
              <dt>Domaine</dt><dd className="mono">{rootDomain}</dd>
              <dt>Boutiques</dt><dd className="mono">{rootDomain}/s/nom, ou leur propre domaine</dd>
              <dt>Contact</dt><dd>{env().CONTACT_EMAIL}</dd>
              <dt>Fuseau</dt><dd>Afrique/Douala (UTC+1)</dd>
              <dt>Devise</dt><dd>Franc CFA (XAF)</dd>
            </dl>
            <p style={{ color: "var(--nx-muted)" }}>Ces valeurs viennent du fichier d'environnement et changent au déploiement.</p>
          </div>
        </section>
      </div>
    </>
  );
}
