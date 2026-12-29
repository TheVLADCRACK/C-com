import Link from "next/link";
import { HealthBanner } from "@/components/platform/console-ui";
import { ActionButton } from "@/components/platform/action-button";
import { Icon } from "@/components/ui/icons";
import { dateTimeFr } from "@/lib/format";
import { resolveErrors, runMaintenance } from "@/server/actions/console";
import { requireArea } from "@/server/auth";
import { checkSystem, listErrors } from "@/server/console";

export const metadata = { title: "Surveillance" };

export default async function Monitoring({ searchParams }: { searchParams: Promise<{ erreurs?: string }> }) {
  await requireArea("console");
  const closed = (await searchParams).erreurs === "classees";
  const [checks, errors] = await Promise.all([checkSystem(), listErrors(closed)]);
  return (
    <>
      <div className="nx-head">
        <div><h1>Surveillance</h1><p>Contrôles faits à l'ouverture de cette page. Une tâche de fond les répète et relit les paiements en attente.</p></div>
        <div className="actions"><ActionButton action={runMaintenance} icon="refresh">Tout contrôler</ActionButton></div>
      </div>
      <HealthBanner checks={checks} />
      <section className="nx-panel">
        <header><span className="nx-label">Services</span></header>
        <div className="nx-checks" style={{ paddingTop: 12 }}>
          {checks.map((c) => <div key={c.label}><i data-state={!c.ok ? "bad" : c.warn ? "warn" : "ok"} /><b style={{ fontWeight: 600 }}>{c.label}</b><span className="num" style={{ color: "var(--nx-muted)", fontSize: 13 }}>{c.ms !== undefined ? `${c.ms} ms` : ""}</span><small>{c.detail}</small></div>)}
        </div>
      </section>
      <section className="nx-panel" id="erreurs">
        <header>
          <span className="nx-label">Erreurs</span>
          <nav className="nx-segment" aria-label="Filtrer les erreurs"><Link href="/surveillance#erreurs" aria-current={!closed}>Ouvertes</Link><Link href="/surveillance?erreurs=classees#erreurs" aria-current={closed}>Classées</Link></nav>
          {!closed && errors.length > 1 && <form action={resolveErrors.bind(null, null)} style={{ marginLeft: "auto" }}><button className="nx-btn sm" type="submit">Tout classer</button></form>}
        </header>
        <div style={{ marginTop: 14 }}>
          {errors.map((e) => (
            <div className="nx-err" key={e.fingerprint}>
              <div><p>{e.message}</p><small>{e.source}{e.path && ` · ${e.path}`} · {e.count} fois · vue le {dateTimeFr(new Date(e.last_at).toISOString())}</small></div>
              {!closed && <form action={resolveErrors.bind(null, e.fingerprint)}><button className="nx-btn sm" type="submit"><Icon name="check" size={14} /> Classer</button></form>}
            </div>
          ))}
          {!errors.length && <div className="nx-empty"><strong>{closed ? "Aucune erreur classée." : "Aucune erreur ouverte."}</strong><p>Toute erreur du serveur ou d'un prestataire arrive ici, sans donnée client. Une erreur classée se rouvre si elle se reproduit.</p></div>}
        </div>
      </section>
    </>
  );
}
