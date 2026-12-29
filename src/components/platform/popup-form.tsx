"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/ui/icons";
import { needsPromo, type Popup, type PopupKind, POPUPS } from "@/lib/popup";
import { savePopup, setPopup } from "@/server/actions/boutique";
import { uploadImage } from "@/server/actions/manage";

export type PopupPromo = { id: string; name: string; code: string | null; ends: boolean; label: string };
const EMPTY: Omit<Popup, "id"> = { kind: "bienvenue", name: "", active: true, promotionId: null, page: "toutes", delay: 6, title: "", message: "", image: "", button: "", href: "/shop", ask: "whatsapp", askName: false };
const start = (kind: PopupKind): Omit<Popup, "id"> => ({ ...EMPTY, kind, name: POPUPS[kind].label, ...POPUPS[kind].start });

/** Création ou modification d'une fenêtre, avec son aperçu. */
export function PopupForm({ storeSlug, promos, initial }: { storeSlug: string; promos: PopupPromo[]; initial?: Popup }) {
  const router = useRouter(), [busy, run] = useTransition(), [err, setErr] = useState("");
  const [f, setF] = useState<Omit<Popup, "id">>(initial ?? start("bienvenue"));
  const set = (p: Partial<Popup>) => { setF((x) => ({ ...x, ...p })); setErr(""); };
  const usable = promos.filter((p) => (f.kind === "rebours" ? p.ends : !!p.code)), promo = usable.find((p) => p.id === f.promotionId);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const { name, active, kind, page, delay, title, message, image, button, href, ask, askName } = f;
      const r = await savePopup(storeSlug, { name, active, kind, page, delay, title, message, image, button, href, ask, askName, promotionId: promo?.id ?? null }, initial?.id).catch(() => ({ ok: false as const, error: "Enregistrement impossible. Réessayez." }));
      if (!r.ok) return setErr(r.error);
      router.push(`/b/${storeSlug}/popups`); router.refresh();
    });
  };
  const upload = (file: File) => run(async () => { const fd = new FormData(); fd.append("file", file); const r = await uploadImage(storeSlug, "stores", fd); if (r.ok) set({ image: r.src }); else setErr(r.error); });
  const field = (label: string, el: React.ReactNode, hint?: string) => <label className="nx-field"><span>{label}</span>{el}{hint && <small>{hint}</small>}</label>;
  return (
    <form className="nx-grid form" onSubmit={submit} noValidate>
      <div className="nx-card nx-grid">
        {!initial && <fieldset className="nx-field nx-kinds"><legend>Modèle</legend>
          {(Object.keys(POPUPS) as PopupKind[]).map((k) => <label key={k}><input type="radio" name="kind" checked={f.kind === k} onChange={() => { setF(start(k)); setErr(""); }} /><b>{POPUPS[k].label}</b><small>{POPUPS[k].detail}</small></label>)}
        </fieldset>}
        {(needsPromo(f.kind) || f.kind === "contact") && field(f.kind === "contact" ? "Code offert après l'inscription" : "Promotion", <select className="nx-select" value={promo?.id ?? ""} onChange={(e) => set({ promotionId: e.target.value || null })}><option value="">{f.kind === "contact" ? "Aucun" : "Choisir…"}</option>{usable.map((p) => <option key={p.id} value={p.id}>{p.name}{p.code && ` · ${p.code}`}</option>)}</select>,
          usable.length ? undefined : f.kind === "rebours" ? "Créez d'abord une promotion avec une date de fin." : "Créez d'abord une promotion avec un code.")}
        {field("Titre", <input className="nx-input" maxLength={80} value={f.title} onChange={(e) => set({ title: e.target.value })} />)}
        {field("Texte", <textarea className="nx-textarea" style={{ minHeight: 70 }} maxLength={300} value={f.message} onChange={(e) => set({ message: e.target.value })} />)}
        <div className="nx-form-grid">
          {field("Bouton", <input className="nx-input" maxLength={40} value={f.button} placeholder="Aucun" onChange={(e) => set({ button: e.target.value })} />)}
          {f.kind !== "contact" && field("Lien du bouton", <input className="nx-input mono" maxLength={300} value={f.href} onChange={(e) => set({ href: e.target.value })} />, "/shop, /produits/… ou https://…")}
          {f.kind === "contact" && field("Contact demandé", <select className="nx-select" value={f.ask} onChange={(e) => set({ ask: e.target.value as Popup["ask"] })}><option value="whatsapp">WhatsApp</option><option value="email">Email</option><option value="deux">L'un ou l'autre</option></select>)}
          {field("Page", <select className="nx-select" value={f.page} onChange={(e) => set({ page: e.target.value as Popup["page"] })}><option value="toutes">Toutes</option><option value="accueil">Accueil</option><option value="shop">Liste des produits</option><option value="produit">Fiches produit</option></select>, "Jamais pendant une commande.")}
          {field("S'ouvre après (secondes)", <input className="nx-input mono" type="number" min={0} max={120} value={f.delay} onChange={(e) => set({ delay: Math.max(0, Math.min(120, Math.round(Number(e.target.value) || 0))) })} />)}
          {field("Nom dans l'outil", <input className="nx-input" maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} />)}
        </div>
        {f.kind === "contact" && <label className="nx-check"><input type="checkbox" checked={f.askName} onChange={(e) => set({ askName: e.target.checked })} /> Demander aussi le prénom</label>}
        <div className="nx-field"><span>Image</span><div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <label className="nx-btn sm"><Icon name="image" size={14} /> {f.image ? "Remplacer" : "Ajouter une image"}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => { const x = e.target.files?.[0]; if (x) upload(x); e.target.value = ""; }} /></label>
          {f.image && <button type="button" className="nx-btn sm" onClick={() => set({ image: "" })}>Retirer</button>}
        </div></div>
        <label className="nx-check"><input type="checkbox" checked={f.active} onChange={(e) => set({ active: e.target.checked })} /> Active</label>
        {err && <small role="alert" style={{ color: "var(--nx-red)" }}>{err}</small>}
        <button className="nx-btn dark" style={{ justifySelf: "start" }} disabled={busy}><Icon name="check" size={16} /> {busy ? "Un instant…" : initial ? "Enregistrer" : "Créer la fenêtre"}</button>
      </div>
      <div className="nx-popview" aria-label="Aperçu"><small className="muted">Aperçu : les couleurs et le titre suivront le style de la boutique.</small>
        <div>{f.image && <img src={f.image} alt="" />}
          <section>{promo && needsPromo(f.kind) && <i>{promo.label}</i>}<b>{f.title || "Titre"}</b>{f.message && <p>{f.message}</p>}
            {f.kind === "code" && <code>{promo?.code ?? "CODE"}</code>}{f.kind === "rebours" && <code>02 j · 14 h · 36 min</code>}
            {f.kind === "contact" && <>{f.askName && <span>Prénom</span>}<span>{f.ask === "email" ? "Email" : f.ask === "whatsapp" ? "Numéro WhatsApp" : "WhatsApp ou email"}</span></>}
            {(f.button || f.kind === "contact") && <em>{f.button || "Je m'inscris"}</em>}</section></div>
      </div>
    </form>
  );
}

export function PopupActions({ storeSlug, id, name, active }: { storeSlug: string; id: string; name: string; active: boolean }) {
  const router = useRouter(), [busy, start] = useTransition(), [err, setErr] = useState("");
  const run = (action: "on" | "off" | "delete") => start(async () => { const r = await setPopup(storeSlug, id, action).catch(() => ({ ok: false as const, error: "Action impossible. Réessayez." })); setErr(r.ok ? "" : r.error); router.refresh(); });
  return (
    <span style={{ display: "flex", gap: 4, justifyContent: "flex-end", flexWrap: "wrap" }}>
      <button type="button" className="nx-btn sm" disabled={busy} onClick={() => run(active ? "off" : "on")}>{active ? "Désactiver" : "Activer"}</button>
      <button type="button" className="nx-btn sm icon danger" disabled={busy} aria-label={`Supprimer ${name}`} onClick={() => { if (confirm(`Supprimer la fenêtre « ${name} » ?`)) run("delete"); }}><Icon name="trash" size={14} /></button>
      {err && <small role="alert" style={{ color: "var(--nx-red)" }}>{err}</small>}
    </span>
  );
}
