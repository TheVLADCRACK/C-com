"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/ui/icons";
import { type Checkout, type CustomField, FIELDS } from "@/lib/checkout";
import { saveCheckout } from "@/server/actions/boutique";

const ALWAYS = ["Prénom", "Nom", "Téléphone", "Ville"];
const newId = () => `x${Math.random().toString(36).slice(2, 8).padEnd(6, "0")}`;

/** Formulaire de commande : pour chaque champ, affiché ou non, obligatoire ou non ; puis les champs propres à la boutique. */
export function CheckoutEditor({ storeSlug, initial }: { storeSlug: string; initial: Checkout }) {
  const router = useRouter(), [c, setC] = useState(initial), [busy, start] = useTransition(), [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (p: Partial<Checkout>) => { setC((x) => ({ ...x, ...p })); setMsg(null); };
  const custom = (i: number, p: Partial<CustomField>) => set({ custom: c.custom.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const move = (i: number, d: number) => { const l = [...c.custom]; [l[i], l[i + d]] = [l[i + d]!, l[i]!]; set({ custom: l }); };
  const save = () => start(async () => {
    const clean = { ...c, custom: c.custom.map((x) => ({ ...x, label: x.label.trim(), options: [...new Set(x.options.map((o) => o.trim()).filter(Boolean))] })) };
    const r = await saveCheckout(storeSlug, clean).catch(() => ({ ok: false as const, error: "Enregistrement impossible. Réessayez." }));
    setMsg(r.ok ? { ok: true, text: r.message ?? "Enregistré." } : { ok: false, text: r.error });
    if (r.ok) { setC(clean); router.refresh(); }
  });
  return (
    <div className="nx-grid" style={{ maxWidth: 760 }}>
      <section className="nx-panel">
        <header><span className="nx-label">Champs du formulaire</span></header>
        <div className="nx-card flush"><div className="nx-tablewrap"><table className="nx-table">
          <thead><tr><th scope="col">Champ</th><th scope="col">Affiché</th><th scope="col">Obligatoire</th></tr></thead>
          <tbody>
            {ALWAYS.map((l) => <tr key={l}><td><strong>{l}</strong></td><td colSpan={2} className="muted">Toujours : indispensable pour livrer</td></tr>)}
            {FIELDS.map((f) => { const m = c.fields[f.key]; return (
              <tr key={f.key}><td style={{ whiteSpace: "normal" }}><strong>{f.label}</strong><br /><small className="muted">{f.detail}</small></td>
                <td><input type="checkbox" className="nx-tick" aria-label={`Afficher ${f.label}`} checked={m !== "off"} onChange={(e) => set({ fields: { ...c.fields, [f.key]: e.target.checked ? "on" : "off" } })} /></td>
                <td>{f.key === "whatsapp" ? <span className="muted">Facultatif</span> : <input type="checkbox" className="nx-tick" aria-label={`Rendre ${f.label} obligatoire`} checked={m === "required"} onChange={(e) => set({ fields: { ...c.fields, [f.key]: e.target.checked ? "required" : "on" } })} />}</td></tr>
            ); })}
          </tbody>
        </table></div></div>
      </section>
      <section className="nx-panel">
        <header><span className="nx-label">Vos champs</span>{c.custom.length < 8 && <button type="button" className="nx-btn sm" onClick={() => set({ custom: [...c.custom, { id: newId(), label: "", required: false, options: [] }] })}><Icon name="plus" size={14} /> Ajouter un champ</button>}</header>
        <div className="nx-card nx-grid">
          {!c.custom.length && <p className="muted">Aucun. Exemples : taille, couleur souhaitée, heure de passage.</p>}
          {c.custom.map((x, i) => (
            <div key={x.id} className="nx-grid" style={{ gap: 8, paddingBottom: 14, borderBottom: "1px solid var(--nx-line)" }}>
              <label className="nx-field"><span>Nom du champ</span><input className="nx-input" value={x.label} maxLength={60} onChange={(e) => custom(i, { label: e.target.value })} /></label>
              <label className="nx-field"><span>Choix proposés (un par ligne)</span><textarea className="nx-textarea" style={{ minHeight: 64 }} value={x.options.join("\n")} onChange={(e) => custom(i, { options: e.target.value.split("\n").slice(0, 20) })} /><small>Vide : le client écrit librement.</small></label>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <label className="nx-check" style={{ marginRight: "auto" }}><input type="checkbox" checked={x.required} onChange={(e) => custom(i, { required: e.target.checked })} /> Obligatoire</label>
                <button type="button" className="nx-btn sm icon" aria-label="Monter" disabled={!i} onClick={() => move(i, -1)}><Icon name="up" size={14} /></button>
                <button type="button" className="nx-btn sm icon" aria-label="Descendre" disabled={i === c.custom.length - 1} onClick={() => move(i, 1)}><Icon name="down" size={14} /></button>
                <button type="button" className="nx-btn sm icon danger" aria-label={`Supprimer ${x.label || "le champ"}`} onClick={() => set({ custom: c.custom.filter((_, j) => j !== i) })}><Icon name="trash" size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="nx-panel">
        <header><span className="nx-label">Code promo</span></header>
        <div className="nx-card nx-grid"><label className="nx-check"><input type="checkbox" checked={c.promo} onChange={(e) => set({ promo: e.target.checked })} /> Proposer « J'ai un code promo »</label><small className="muted">Le lien n'apparaît que si l'un de vos codes est en cours. Le champ s'ouvre au clic.</small></div>
      </section>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" className="nx-btn dark" disabled={busy} onClick={save}><Icon name="check" size={16} /> {busy ? "Enregistrement…" : "Enregistrer"}</button>
        {msg && <small role={msg.ok ? "status" : "alert"} style={{ color: msg.ok ? "var(--nx-green)" : "var(--nx-red)" }}>{msg.text}</small>}
      </div>
    </div>
  );
}
