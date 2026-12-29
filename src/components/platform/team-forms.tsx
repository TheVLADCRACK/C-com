"use client";
import { useActionState, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { AREAS } from "@/lib/access";
import { inviteStaff, saveMember } from "@/server/actions/console";

type Store = { id: string; name: string };

function Rights({ stores, areas = [], storeIds = null }: { stores: Store[]; areas?: string[]; storeIds?: string[] | null }) {
  const [some, setSome] = useState(storeIds !== null);
  return (
    <>
      <fieldset className="nx-rights"><legend>Droits</legend>
        {Object.entries(AREAS).map(([k, a]) => <label key={k}><input type="checkbox" name="areas" value={k} defaultChecked={areas.includes(k)} /><span><b>{a.label}</b><small>{a.detail}</small></span></label>)}
      </fieldset>
      <fieldset className="nx-rights"><legend>Boutiques</legend>
        <label><input type="radio" name="scope" value="all" checked={!some} onChange={() => setSome(false)} /><span><b>Toutes, y compris les prochaines</b></span></label>
        <label><input type="radio" name="scope" value="some" checked={some} onChange={() => setSome(true)} /><span><b>Seulement celles choisies</b></span></label>
        {some && <div className="nx-chips" style={{ paddingLeft: 26 }}>{stores.map((s) => <label key={s.id}><input type="checkbox" name="stores" value={s.id} defaultChecked={storeIds?.includes(s.id)} />{s.name}</label>)}</div>}
      </fieldset>
    </>
  );
}

export function InviteForm({ stores }: { stores: Store[] }) {
  const [res, action, busy] = useActionState(inviteStaff, undefined), [copied, setCopied] = useState(false);
  if (res?.ok) return (
    <div className="nx-grid">
      <p>Envoyez ce lien à <b>{res.email}</b>. Il sert une seule fois, pendant 7 jours, et ne sera plus affiché.</p>
      <p className="nx-code" style={{ padding: 12 }}>{res.link}</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="nx-btn dark" onClick={() => void navigator.clipboard.writeText(res.link).then(() => setCopied(true), () => setCopied(false))}><Icon name={copied ? "check" : "copy"} size={16} /> {copied ? "Lien copié" : "Copier le lien"}</button>
        <button type="button" className="nx-btn" onClick={() => window.location.reload()}>Inviter une autre personne</button>
      </div>
    </div>
  );
  return (
    <form action={action} className="nx-grid">
      <label className="nx-field"><span>Email</span><input className="nx-input" type="email" name="email" required autoComplete="off" /></label>
      <Rights stores={stores} />
      {res && !res.ok && <p role="alert" style={{ color: "var(--nx-red)" }}>{res.error}</p>}
      <button className="nx-btn dark" type="submit" disabled={busy}>{busy ? "Création…" : "Créer l'invitation"}</button>
    </form>
  );
}

export function MemberForm({ member, stores }: { member: { id: string; active: boolean; areas: string[]; storeIds: string[] | null }; stores: Store[] }) {
  const [res, action, busy] = useActionState(saveMember.bind(null, member.id), undefined);
  return (
    <form action={action} className="nx-grid">
      <Rights stores={stores} areas={member.areas} storeIds={member.storeIds} />
      <label className="nx-check"><input type="checkbox" className="nx-toggle" name="active" defaultChecked={member.active} /> Accès actif</label>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <button className="nx-btn dark" type="submit" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer les droits"}</button>
        {res && <small role={res.ok ? "status" : "alert"} style={{ color: `var(--nx-${res.ok ? "green" : "red"})` }}>{res.ok ? res.message : res.error}</small>}
      </div>
    </form>
  );
}
