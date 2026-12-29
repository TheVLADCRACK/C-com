"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { doualaIso, xaf } from "@/lib/format";
import { MAX_QTY, type Promo, seasons } from "@/lib/promo";
import { savePromotion, setPromotion } from "@/server/actions/manage";
import { Icon } from "@/components/ui/icons";

type Kind = Promo["kind"];
export type OfferProduct = { slug: string; name: string; price: number; variants: { sku: string; label: string }[] };
type Form = {
  name: string; code: string; kind: Kind; value: string; category: string; slugs: string[]; minSubtotal: string; from: string; to: string; maxUses: string; oncePerCustomer: boolean; banner: boolean; title: string; message: string;
  items: { slug: string; qty: string }[]; qty: string; tiers: { qty: string; percent: string }[]; buy: string; free: string; gift: string;
};
const local = (iso: string | null) => (iso ? doualaIso(iso).slice(0, 16) : "");
const digits = (s: string) => Number(s.replace(/\s/g, "")) || 0;

const KINDS: Record<Kind, { label: string; detail: string; value?: string }> = {
  percent: { label: "Remise en %", detail: "−15 % sur la boutique ou une catégorie.", value: "Remise en %" },
  amount: { label: "Remise en FCFA", detail: "−2 000 FCFA sur la commande.", value: "Remise en FCFA" },
  shipping: { label: "Livraison offerte", detail: "Avec ou sans achat minimum." },
  pack: { label: "Pack à prix fixe", detail: "Des articles précis vendus ensemble.", value: "Prix du pack en FCFA" },
  lot: { label: "Pack au choix", detail: "3 articles au choix pour 10 000 FCFA.", value: "Prix du lot en FCFA" },
  tiers: { label: "Prix dégressif", detail: "Plus le client en prend, moins il paie." },
  bogo: { label: "Achetés et offerts", detail: "2 achetés, le 3e offert." },
  gift: { label: "Cadeau dès un montant", detail: "Un article offert à partir d'un total." },
};

/** Création ou modification d'une promotion. Les heures sont celles de Douala. */
export function PromotionForm({ storeSlug, categories, products, today, initial }: { storeSlug: string; categories: { path: string; name: string }[]; products: OfferProduct[]; today: string; initial?: Promo }) {
  const router = useRouter(), [busy, start] = useTransition(), [err, setErr] = useState(""), c = initial?.config;
  const [f, setF] = useState<Form>({
    name: initial?.name ?? "", code: initial?.code ?? "", kind: initial?.kind ?? "percent", value: initial ? String(initial.value || "") : "10", category: initial?.category ?? "", slugs: c?.slugs ?? [], minSubtotal: initial?.minSubtotal ? String(initial.minSubtotal) : "",
    from: initial ? local(initial.startsAt) : `${today}T00:00`, to: local(initial?.endsAt ?? null), maxUses: initial?.maxUses ? String(initial.maxUses) : "", oncePerCustomer: initial?.oncePerCustomer ?? false,
    banner: initial?.banner ?? true, title: initial?.title ?? "", message: initial?.message ?? "",
    items: c?.items?.map((i) => ({ slug: i.slug, qty: String(i.qty) })) ?? [{ slug: "", qty: "1" }, { slug: "", qty: "1" }], qty: String(c?.qty ?? 3),
    tiers: c?.tiers?.map((t) => ({ qty: String(t.qty), percent: String(t.percent) })) ?? [{ qty: "2", percent: "5" }, { qty: "3", percent: "10" }], buy: String(c?.buy ?? 2), free: String(c?.free ?? 1), gift: c?.gift ?? "",
  });
  const set = (p: Partial<Form>) => { setF((x) => ({ ...x, ...p })); setErr(""); };
  const field = (label: string, el: React.ReactNode, hint?: string) => <label className="nx-field"><span>{label}</span>{el}{hint && <small>{hint}</small>}</label>;
  const num = (value: string, onChange: (v: string) => void, label?: string) => <input className="nx-input mono" inputMode="numeric" value={value} aria-label={label} onChange={(e) => onChange(e.target.value)} />;
  const items = f.items.filter((i) => i.slug), usual = items.reduce((n, i) => n + (products.find((p) => p.slug === i.slug)?.price ?? 0) * digits(i.qty), 0);
  const choose = f.kind === "lot" || f.kind === "tiers" || f.kind === "bogo";
  const config = (): Promo["config"] => ({
    ...(choose && f.slugs.length > 0 && { slugs: f.slugs }),
    ...(f.kind === "pack" && { items: items.map((i) => ({ slug: i.slug, qty: digits(i.qty) || 1 })) }),
    ...(f.kind === "lot" && { qty: digits(f.qty) }),
    ...(f.kind === "tiers" && { tiers: f.tiers.filter((t) => digits(t.qty) && digits(t.percent)).map((t) => ({ qty: digits(t.qty), percent: digits(t.percent) })) }),
    ...(f.kind === "bogo" && { buy: digits(f.buy), free: digits(f.free) }),
    ...(f.kind === "gift" && f.gift && { gift: f.gift }),
  });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await savePromotion(storeSlug, { name: f.name, code: f.code.trim().toUpperCase(), kind: f.kind, value: KINDS[f.kind].value ? digits(f.value) : 0, config: config(), category: f.kind === "pack" || f.slugs.length && choose ? "" : f.category, minSubtotal: digits(f.minSubtotal), from: f.from, to: f.to, maxUses: digits(f.maxUses) || null, oncePerCustomer: f.oncePerCustomer, banner: f.banner, title: f.title, message: f.message }, initial?.id)
        .catch(() => ({ ok: false as const, error: "Enregistrement impossible. Réessayez." }));
      if (!r.ok) return setErr(r.error);
      router.push(`/b/${storeSlug}/promotions`); router.refresh();
    });
  };
  return (
    <form className="nx-card nx-grid" onSubmit={submit} noValidate>
      <fieldset className="nx-field nx-kinds"><legend>Quelle offre ?</legend>
        {(Object.keys(KINDS) as Kind[]).map((k) => <label key={k}><input type="radio" name="kind" checked={f.kind === k} onChange={() => set({ kind: k, value: "" })} /><b>{KINDS[k].label}</b><small>{KINDS[k].detail}</small></label>)}
      </fieldset>
      {!initial && (f.kind === "percent" || f.kind === "shipping") && <div className="nx-field"><span>Partir d'une période de l'année</span><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {seasons(today).map((s) => <button key={s.id} type="button" className="nx-btn sm" onClick={() => set({ name: s.name, title: s.title, from: s.from, to: s.to, kind: s.kind, value: String(s.value || ""), code: s.code, banner: true, oncePerCustomer: s.id === "bienvenue" })}>{s.name}</button>)}
      </div></div>}

      {f.kind === "pack" && <div className="nx-field"><span>Articles du pack</span>
        {f.items.map((it, i) => <div key={i} className="nx-line">
          <select className="nx-select" aria-label={`Article ${i + 1}`} value={it.slug} onChange={(e) => set({ items: f.items.map((x, j) => (j === i ? { ...x, slug: e.target.value } : x)) })}><option value="">Choisir…</option>{products.map((p) => <option key={p.slug} value={p.slug}>{p.name} · {xaf(p.price)}</option>)}</select>
          {num(it.qty, (qty) => set({ items: f.items.map((x, j) => (j === i ? { ...x, qty } : x)) }), "Quantité")}
          <button type="button" className="nx-btn sm icon" aria-label="Retirer l'article" disabled={f.items.length === 1} onClick={() => set({ items: f.items.filter((_, j) => j !== i) })}><Icon name="trash" size={14} /></button>
        </div>)}
        {f.items.length < 8 && <button type="button" className="nx-btn sm" style={{ justifySelf: "start" }} onClick={() => set({ items: [...f.items, { slug: "", qty: "1" }] })}><Icon name="plus" size={14} /> Article</button>}
        {usual > 0 && <small>Prix habituel : {xaf(usual)}{digits(f.value) > 0 && (digits(f.value) < usual ? `. Le client économise ${xaf(usual - digits(f.value))}.` : ". Le prix du pack doit être plus bas.")}</small>}
      </div>}
      {f.kind === "tiers" && <div className="nx-field"><span>Paliers, pour un même produit</span>
        {f.tiers.map((x, i) => <div key={i} className="nx-line even">
          <label>Dès {num(x.qty, (qty) => set({ tiers: f.tiers.map((y, j) => (j === i ? { ...y, qty } : y)) }), "Quantité")} pièces</label>
          <label>− {num(x.percent, (percent) => set({ tiers: f.tiers.map((y, j) => (j === i ? { ...y, percent } : y)) }), "Remise en %")} %</label>
          <button type="button" className="nx-btn sm icon" aria-label="Retirer le palier" disabled={f.tiers.length === 1} onClick={() => set({ tiers: f.tiers.filter((_, j) => j !== i) })}><Icon name="trash" size={14} /></button>
        </div>)}
        {f.tiers.length < 5 && <button type="button" className="nx-btn sm" style={{ justifySelf: "start" }} onClick={() => set({ tiers: [...f.tiers, { qty: "", percent: "" }] })}><Icon name="plus" size={14} /> Palier</button>}
        <small>De 2 à {MAX_QTY} pièces, 90 % au plus.</small>
      </div>}

      <div className="nx-form-grid">
        {field("Nom", <input className="nx-input" maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} />, "Visible sur le panier du client.")}
        {field("Code promo", <input className="nx-input" maxLength={30} value={f.code} placeholder="Facultatif" onChange={(e) => set({ code: e.target.value.toUpperCase() })} />, f.code ? "L'offre s'applique quand le client saisit ce code." : "Vide : l'offre s'applique toute seule.")}
        {f.kind === "lot" && field("Nombre d'articles", num(f.qty, (qty) => set({ qty })))}
        {KINDS[f.kind].value && field(KINDS[f.kind].value!, num(f.value, (value) => set({ value })))}
        {f.kind === "bogo" && <>{field("Articles achetés", num(f.buy, (buy) => set({ buy })))}{field("Articles offerts", num(f.free, (free) => set({ free })), "Les moins chers du lot.")}</>}
        {f.kind === "gift" && field("Article offert", <select className="nx-select" value={f.gift} onChange={(e) => set({ gift: e.target.value })}><option value="">Choisir…</option>{products.flatMap((p) => p.variants.map((v) => <option key={v.sku} value={v.sku}>{v.label}</option>))}</select>, "Il sort du stock. Épuisé : l'offre s'arrête toute seule.")}
        {field(f.kind === "gift" ? "À partir de (FCFA)" : "Achat minimum en FCFA", <input className="nx-input mono" inputMode="numeric" value={f.minSubtotal} placeholder="0" onChange={(e) => set({ minSubtotal: e.target.value })} />)}
        {field("Début", <input type="datetime-local" className="nx-input" value={f.from} onChange={(e) => set({ from: e.target.value })} />, "Heure de Douala.")}
        {field("Fin", <input type="datetime-local" className="nx-input" value={f.to} onChange={(e) => set({ to: e.target.value })} />, f.to ? "Le compte à rebours s'arrête à cette heure." : "Sans fin : pas de compte à rebours.")}
        {f.kind !== "pack" && !f.slugs.length && field("Catégorie concernée", <select className="nx-select" value={f.category} onChange={(e) => set({ category: e.target.value })}><option value="">Toute la boutique</option>{categories.map((x) => <option key={x.path} value={x.path}>{x.name}</option>)}</select>)}
        {field("Nombre d'utilisations", <input className="nx-input mono" inputMode="numeric" value={f.maxUses} placeholder="Illimité" onChange={(e) => set({ maxUses: e.target.value })} />)}
      </div>
      {choose && <details className="nx-field" open={f.slugs.length > 0}><summary>Seulement certains produits{f.slugs.length > 0 && ` (${f.slugs.length})`}</summary>
        <div className="nx-picks">{products.map((p) => <label key={p.slug} className="nx-check"><input type="checkbox" checked={f.slugs.includes(p.slug)} disabled={!f.slugs.includes(p.slug) && f.slugs.length >= 50} onChange={(e) => set({ slugs: e.target.checked ? [...f.slugs, p.slug] : f.slugs.filter((s) => s !== p.slug) })} /> {p.name}</label>)}</div>
      </details>}
      <label className="nx-check"><input type="checkbox" checked={f.oncePerCustomer} onChange={(e) => set({ oncePerCustomer: e.target.checked })} /> Une seule fois par client (numéro de téléphone)</label>
      <div className="nx-form-grid">
        {field("Titre affiché", <input className="nx-input" maxLength={80} value={f.title} placeholder={f.name || "Black Friday"} onChange={(e) => set({ title: e.target.value })} />)}
        {field("Message", <input className="nx-input" maxLength={200} value={f.message} placeholder="Facultatif" onChange={(e) => set({ message: e.target.value })} />)}
      </div>
      <label className="nx-check"><input type="checkbox" checked={f.banner} onChange={(e) => set({ banner: e.target.checked })} /> Bandeau en haut de la boutique</label>
      {f.code && !f.banner && <p className="nx-sample">Ce code reste privé : il n'apparaît pas sur la boutique, sauf si vous le montrez dans une fenêtre.</p>}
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
