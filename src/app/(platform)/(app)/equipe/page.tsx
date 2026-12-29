import { redirect } from "next/navigation";
import { InviteForm, MemberForm } from "@/components/platform/team-forms";
import { AREAS, isArea } from "@/lib/access";
import { dateTimeFr } from "@/lib/format";
import { cancelInvite } from "@/server/actions/console";
import { isOwner, requireStaff } from "@/server/auth";
import { listInvites, listStaff, listStores } from "@/server/repo";

export const metadata = { title: "Équipe et droits" };

export default async function Team() {
  if (!(await requireStaff()).owner) redirect("/?refus=1");
  const [staff, invites, all] = await Promise.all([listStaff(), listInvites(), listStores()]);
  const stores = all.map(({ id, name }) => ({ id, name }));
  const areaNames = (a: string[]) => a.filter(isArea).map((x) => AREAS[x].label).join(", ") || "Aucun droit";
  const scope = (ids: string[] | null) => (ids === null ? "Toutes les boutiques" : ids.map((i) => stores.find((s) => s.id === i)?.name).filter(Boolean).join(", ") || "Aucune boutique");
  return (
    <>
      <div className="nx-head"><div><h1>Équipe et droits</h1><p>Vous seul créez les accès et choisissez ce que chacun peut faire. Un droit retiré s'applique à l'action suivante.</p></div></div>
      <div className="nx-grid form">
        <section className="nx-panel">
          <header><span className="nx-label">Membres</span></header>
          <div style={{ marginTop: 12 }}>
            {staff.map((m) => {
              const owner = isOwner(m.email);
              const line = <><span className="nx-avatar">{m.name.slice(0, 1).toUpperCase()}</span><span style={{ flex: 1, minWidth: 0 }}><b style={{ fontWeight: 600 }}>{m.name}</b><br /><small>{m.email}</small></span><span className={`nx-pill ${owner ? "info" : m.active ? "ok" : "off"}`}>{owner ? "Propriétaire" : m.active ? "Actif" : "Désactivé"}</span></>;
              return owner ? <div className="nx-member" key={m.id}><div className="top">{line}</div></div> : (
                <details className="nx-member" key={m.id}>
                  <summary className="top">{line}</summary>
                  <p><small>{areaNames(m.areas)} · {scope(m.store_ids)} · {m.last_seen ? `vu le ${dateTimeFr(new Date(m.last_seen).toISOString())}` : "jamais connecté"}</small></p>
                  <MemberForm member={{ id: m.id, active: m.active, areas: m.areas, storeIds: m.store_ids }} stores={stores} />
                </details>
              );
            })}
          </div>
          {invites.length > 0 && <>
            <header><span className="nx-label">Invitations en attente</span></header>
            <div style={{ marginTop: 12 }}>
              {invites.map((i) => (
                <div className="nx-err" key={i.token_hash}><div><p>{i.email}</p><small>{areaNames(i.areas)} · {scope(i.store_ids)} · valable jusqu'au {dateTimeFr(new Date(i.expires_at).toISOString())}</small></div>
                  <form action={cancelInvite.bind(null, i.token_hash)}><button className="nx-btn sm danger" type="submit">Annuler</button></form></div>
              ))}
            </div>
          </>}
        </section>
        <section className="nx-panel"><header><span className="nx-label">Inviter un administrateur</span></header><div className="nx-card"><InviteForm stores={stores} /></div></section>
      </div>
    </>
  );
}
