"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { doualaIso } from "@/lib/format";
import { type Promo, seasons } from "@/lib/promo";
import { savePromotion, setPromotion } from "@/server/actions/manage";
import { Icon } from "@/components/ui/icons";

type Form = { name: string; code: string; kind: Promo["kind"]; value: string; category: string; minSubtotal: string; from: string; to: string; maxUses: string; oncePerCustomer: boolean; banner: boolean; popup: boolean; title: string; message: string };
const local = (iso: string | null) => (iso ? doualaIso(iso).slice(0, 16) : "");
const digits = (s: string) => Number(s.replace(/\s/g, "")) || 0;

/** Création ou modification d'une promotion. Les heures sont celles de Douala. */
export function PromotionForm({ storeSlug, categories, today, initial }: { storeSlug: string; categories: { path: string; name: string }[]; today: string; initial?: Promo }) {
  const router = useRouter(), [busy, start] = useTransition(), [err, setErr] = useState("");
  const [f, setF] = useState<Form>({
    name: initial?.name ?? "", code: initial?.code ?? "", kind: initial?.kind ?? "percent", value: initial ? String(initial.value || "") : "10", category: initial?.category ?? "", minSubtotal: initial?.minSubtotal ? String(initial.minSubtotal) : "",
    from: initial ? local(initial.startsAt) : `${today}T00:00`, to: local(initial?.endsAt ?? null), maxUses: initial?.maxUses ? String(initial.maxUses) : "", oncePerCustomer: initial?.oncePerCustomer ?? false,
    banner: initial?.banner ?? true, popup: initial?.popup ?? false, title: initial?.title ?? "", message: initial?.message ?? "",
  });
  const set = (p: Partial<Form>) => { setF((x) => ({ ...x, ...p })); setErr(""); };
  const field = (label: string, el: React.ReactNode, hint?: string) => <label className="nx-field"><span>{label}</span>{el}{hint && <small>{hint}</small>}</label>;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await savePromotion(storeSlug, { name: f.name, code: f.code.trim().toUpperCase(), kind: f.kind, value: f.kind === "shipping" ? 0 : digits(f.value), category: f.category, minSubtotal: digits(f.minSubtotal), from: f.from, to: f.to, maxUses: digits(f.maxUses) || null, oncePerCustomer: f.oncePerCustomer, banner: f.banner, popup: f.popup, title: f.title, message: f.message }, initial?.id)
        .catch(() => ({ ok: false as const, error: "Enregistrement impossible. Réessayez." }));
      if (!r.ok) return setErr(r.error);
      router.push(`/b/${storeSlug}/promotions`); router.refresh();
    });
  };
  return (
    <form className="nx-card nx-grid" onSubmit={submit} noValidate>
      {!initial && <div className="nx-field"><span>Partir d'un modèle</span><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {seasons(today).map((s) => <button key={s.id} type="button" className="nx-btn sm" onClick={() => set({ name: s.name, title: s.title, from: s.from, to: s.to, kind: s.kind, value: String(s.value || ""), code: s.code, banner: true, oncePerCustomer: s.id === "bienvenue" })}>{s.name}</button>)}
      </div></div>}
      <div className="nx-form-grid">
        {field("Nom", <input className="nx-input" maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} />, "Visible sur le panier du client.")}
        {field("Code promo", <input className="nx-input" maxLength={30} value={f.code} placeholder="Facultatif" onChange={(e) => set({ code: e.target.value.toUpperCase() })} />, f.code ? "La remise s'applique quand le client saisit ce code." : "Vide : la remise s'applique toute seule.")}
        {field("Avantage", <select className="nx-select" value={f.kind} onChange={(e) => set({ kind: e.target.value as Promo["kind"], value: "" })}><option value="percent">Pourcentage</option><option value="amount">Montant en FCFA</option><option value="shipping">Livraison offerte</option></select>)}
        {f.kind !== "shipping" && field(f.kind === "percent" ? "Remise en %" : "Remise en FCFA", <input className="nx-input mono" inputMode="numeric" value={f.value} onChange={(e) => set({ value: e.target.value })} />)}
        {field("Début", <input type="datetime-local" className="nx-input" value={f.from} onChange={(e) => set({ from: e.target.value })} />, "Heure de Douala.")}
        {field("Fin", <input type="datetime-local" className="nx-input" value={f.to} onChange={(e) => set({ to: e.target.value })} />, f.to ? "Le compte à rebours s'arrête à cette heure." : "Sans fin : pas de compte à rebours.")}
        {field("Produits concernés", <select className="nx-select" value={f.category} onChange={(e) => set({ category: e.target.value })}><option value="">Toute la boutique</option>{categories.map((c) => <option key={c.path} value={c.path}>{c.name}</option>)}</select>)}
        {field("Achat minimum en FCFA", <input className="nx-input mono" inputMode="numeric" value={f.minSubtotal} placeholder="0" onChange={(e) => set({ minSubtotal: e.target.value })} />)}
        {field("Nombre d'utilisations", <input className="nx-input mono" inputMode="numeric" value={f.maxUses} placeholder="Illimité" onChange={(e) => set({ maxUses: e.target.value })} />)}
      </div>
      <label className="nx-check"><input type="checkbox" checked={f.oncePerCustomer} onChange={(e) => set({ oncePerCustomer: e.target.checked })} /> Une seule fois par client (numéro de téléphone)</label>
      <div className="nx-form-grid">
        {field("Titre affiché", <input className="nx-input" maxLength={80} value={f.title} placeholder={f.name || "Black Friday"} onChange={(e) => set({ title: e.target.value })} />)}
        {field("Message", <input className="nx-input" maxLength={200} value={f.message} placeholder="Facultatif" onChange={(e) => set({ message: e.target.value })} />)}
      </div>
      <label className="nx-check"><input type="checkbox" checked={f.banner} onChange={(e) => set({ banner: e.target.checked })} /> Bandeau en haut de la boutique</label>
      <label className="nx-check"><input type="checkbox" checked={f.popup} onChange={(e) => set({ popup: e.target.checked })} /> Fenêtre d'annonce, une fois par visiteur</label>
      {f.code && !f.banner && !f.popup && <p className="nx-sample">Ce code reste privé : il n'apparaît nulle part sur la boutique. À vous de le donner.</p>}
      {err && <small role="alert" style={{ color: "var(--nx-red)" }}>{err}</small>}
      <button className="nx-btn dark" style={{ justifySelf: "start" }} disabled={busy}><Icon name="check" size={16} /> {busy ? "Enregistrement…" : initial ? "Enregistrer" : "Créer la promotion"}</button>
    </form>
  );
}

/** Mettre en pause, reprendre ou supprimer. */
export function PromotionActions({ storeSlug, id, name, active, ended }: { storeSlug: string; id: string; name: string; active: boolean; ended: boolean }) {
  const router = useRouter(), [busy, start] = useTransition(), [err, setErr] = useState("");
  const run = (action: "pause" | "resume" | "delete") => start(async () => { const r = await setPromotion(storeSlug, id, action).catch(() => ({ ok: false as const, error: "Action impossible. Réessayez." })); setErr(r.ok ? "" : r.error); router.refresh(); });
  return (
    <span style={{ display: "flex", gap: 4, justifyContent: "flex-end", flexWrap: "wrap" }}>
      {!ended && <button type="button" className="nx-btn sm" disabled={busy} onClick={() => run(active ? "pause" : "resume")}>{active ? "Mettre en pause" : "Reprendre"}</button>}
      <button type="button" className="nx-btn sm icon danger" disabled={busy} aria-label={`Supprimer ${name}`} onClick={() => { if (confirm(`Supprimer « ${name} » ? Les commandes déjà passées gardent leur remise.`)) run("delete"); }}><Icon name="trash" size={14} /></button>
      {err && <small role="alert" style={{ color: "var(--nx-red)" }}>{err}</small>}
    </span>
  );
}
