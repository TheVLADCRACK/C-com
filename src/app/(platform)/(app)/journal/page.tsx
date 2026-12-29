import { Pager } from "@/components/platform/pager";
import { dateTimeFr } from "@/lib/format";
import { requireArea } from "@/server/auth";
import { listAudit } from "@/server/console";

export const metadata = { title: "Journal" };
const PER = 50;

export default async function Audit({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireArea("console");
  const page = Math.min(1000, Math.max(1, Math.trunc(Number((await searchParams).page)) || 1));
  const rows = await listAudit(page, PER);
  return (
    <>
      <div className="nx-head"><div><h1>Journal</h1><p>Les actions sensibles de l'équipe, dans toutes les boutiques.</p></div></div>
      <section className="nx-panel">
        <div className="nx-card flush">
          <table className="nx-table">
            <thead><tr><th scope="col">Date</th><th scope="col">Membre</th><th scope="col">Action</th><th scope="col">Objet</th><th scope="col">Boutique</th></tr></thead>
            <tbody>
              {rows.map((r, i) => <tr key={i}><td className="muted">{dateTimeFr(new Date(r.at).toISOString())}</td><td>{r.actor_name}</td><td>{r.action}</td><td className="muted" style={{ maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis" }}>{r.target || "—"}</td><td className="muted">{r.store ?? "Console"}</td></tr>)}
              {!rows.length && <tr><td colSpan={5} className="muted">Aucune action enregistrée.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pager page={page} pages={Math.max(1, Math.ceil(Number(rows[0]?.total ?? 0) / PER))} href={(n) => `/journal?page=${n}`} />
      </section>
    </>
  );
}
