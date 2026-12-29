import Link from "next/link";
import { Kpi } from "@/components/platform/ui";
import { Icon } from "@/components/ui/icons";
import { can, entry } from "@/lib/access";
import { nf, xaf } from "@/lib/format";
import { requireStaff } from "@/server/auth";
import { checkSystem, storeActivity } from "@/server/console";
import { HealthBanner, StorePill } from "@/components/platform/console-ui";

export const metadata = { title: "Vue d'ensemble" };

export default async function Overview({ searchParams }: { searchParams: Promise<{ refus?: string }> }) {
  const me = await requireStaff(), tech = can(me, "console");
  const [stores, checks] = await Promise.all([storeActivity(me.owner ? null : me.storeIds), tech ? checkSystem() : []]);
  const sum = (k: "today" | "pending" | "revenue30" | "visitors") => stores.reduce((n, s) => n + s[k], 0);
  const money = (id: string) => can(me, "compta", id);
  return (
    <>
      <div className="nx-head">
        <div><h1>Bonjour, {me.name.split(" ")[0]}</h1><p>{tech ? "L'état de l'application et l'activité de vos boutiques." : "Vos boutiques."}</p></div>
        {tech && <div className="actions"><Link href="/boutiques/nouvelle" className="nx-btn dark"><Icon name="plus" size={16} /> Créer une boutique</Link></div>}
      </div>
      {(await searchParams).refus && <p className="nx-alert" role="alert">Votre accès n'ouvre pas cet écran. Demandez le droit au propriétaire.</p>}
      {tech && <HealthBanner checks={checks} />}
      <div className="nx-grid k4">
        <Kpi label="Commandes aujourd'hui" value={nf(sum("today"))} delta="Toutes boutiques" />
        <Kpi label="À confirmer" value={nf(sum("pending"))} delta={sum("pending") ? "Appelez ces clients en premier" : "Rien en attente"} />
        <Kpi label="Visiteurs" value={nf(sum("visitors"))} delta="Dernières 24 heures" />
        {stores.length > 0 && stores.every((s) => money(s.id)) && <Kpi label="Encaissé" value={nf(sum("revenue30"))} unit="FCFA" delta="30 derniers jours" />}
      </div>
      <section className="nx-panel">
        <header><span className="nx-label">Boutiques</span><Link href="/boutiques" className="nx-btn sm" style={{ marginLeft: "auto" }}>Tout voir</Link></header>
        <div className="nx-card flush">
          {stores.length === 0 ? <div className="nx-empty"><strong>Aucune boutique.</strong><p>Créez la première : une page d'accueil complète est préparée pour vous.</p></div> : (
            <table className="nx-table">
              <thead><tr><th scope="col">Boutique</th><th scope="col">État</th><th scope="col" className="right">Aujourd'hui</th><th scope="col" className="right">À confirmer</th><th scope="col" className="right">Commandes, 30 j</th><th scope="col" className="right">Encaissé, 30 j</th></tr></thead>
              <tbody>
                {stores.map((s) => (
                  <tr key={s.id}>
                    <td><Link href={`/b/${s.slug}${entry(me, s.id) ?? ""}`} className="nx-prod"><img className="nx-thumb" src={s.logo} alt="" /><strong>{s.name}</strong></Link></td>
                    <td><StorePill status={s.status} /></td>
                    <td className="right num">{s.today}</td>
                    <td className="right num">{s.pending}</td>
                    <td className="right num">{s.orders30}</td>
                    <td className="right num">{money(s.id) ? xaf(s.revenue30) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </>
  );
}
