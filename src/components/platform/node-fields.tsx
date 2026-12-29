"use client";
import { useState } from "react";
import { Icon } from "@/components/ui/icons";
import { type TNode, walk } from "@/lib/tabula";
import { uploadImage } from "@/server/actions/manage";

export type Refs = { slug: string; products: { slug: string; name: string }[]; categories: { path: string; name: string }[]; postCategories: string[]; promos: { id: string; name: string }[] };
type Change = (patch: Partial<TNode>) => void;

const LISTS = ["marquee", "products", "product", "cats", "posts", "promo", "reviews"];
/** Élément que l'on peut remplir : texte, lien, image, icône ou liste de la boutique. */
export const editable = (n: TNode) => n.x !== undefined || n.t === "img" || n.t === "ico" || !!n.s || !!n.h || LISTS.includes(n.t);

/** Champs de l'élément choisi ; pour un bloc, ceux de tout ce qu'il contient. */
export function NodeFields({ root, path, refs, onChange }: { root: TNode; path: string; refs: Refs; onChange: (path: string, patch: Partial<TNode>) => void }) {
  return [...walk(root, path)].filter(([n]) => editable(n)).map(([n, p]) => <Field key={p} n={n} refs={refs} onChange={(patch) => onChange(p, patch)} />);
}

function Field({ n, refs, onChange }: { n: TNode; refs: Refs; onChange: Change }) {
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const label = n.n || { h: "Titre", btn: "Bouton", img: "Image", ico: "Icône", p: "Texte" }[n.t as string] || "Bloc";
  const text = (v: string) => onChange({ x: v, w: undefined }); // un texte réécrit n'est plus un exemple
  const upload = async (file?: File) => {
    if (!file) return;
    const fd = new FormData(); fd.append("file", file);
    setBusy(true); setErr("");
    const r = await uploadImage(refs.slug, "stores", fd).catch(() => ({ ok: false as const, error: "Envoi interrompu. Réessayez." }));
    setBusy(false);
    if (r.ok) onChange({ s: r.src }); else setErr(r.error);
  };
  return (
    <div className="nx-node">
      {n.x !== undefined && <>
        <label className="nx-field"><span>{label}</span>
          {n.t === "btn" || (n.x.length < 50 && !n.x.includes("\n")) ? <input className="nx-input" value={n.x} maxLength={3000} onChange={(e) => text(e.target.value)} /> : <textarea className="nx-textarea" rows={Math.min(8, 2 + Math.ceil(n.x.length / 60))} maxLength={3000} value={n.x} onChange={(e) => text(e.target.value)} />}
        </label>
        {n.w && <p className="nx-sample">Texte d'exemple. Réécrivez-le, ou <button type="button" onClick={() => onChange({ w: undefined })}>confirmez-le</button> s'il est vrai.</p>}
      </>}
      {(n.h !== undefined || n.t === "btn") && <label className="nx-field"><span>Lien{n.x === undefined && ` (${label})`}</span><input className="nx-input" list="nx-links" value={n.h ?? ""} placeholder="/shop" onChange={(e) => onChange({ h: e.target.value })} /></label>}
      {(n.t === "img" || n.s) && <div className="nx-field"><span>{n.t === "img" ? label : "Image de fond"}</span>
        <div className="nx-pic">{n.s && <img src={n.s} alt="" />}<label className="nx-btn sm" aria-disabled={busy}>{busy ? "Envoi…" : "Changer l'image"}<input type="file" className="sr-only" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={(e) => void upload(e.target.files?.[0])} /></label></div>
        {err && <small role="alert" style={{ color: "var(--nx-red)" }}>{err}</small>}
      </div>}
      {n.t === "img" && <label className="nx-field"><span>Description de l'image</span><input className="nx-input" value={n.a ?? ""} maxLength={200} onChange={(e) => onChange({ a: e.target.value })} /></label>}
      {n.t === "ico" && <IconPick d={n.d ?? ""} label={label} onPick={(d) => onChange({ d, f: undefined })} />}
      {LISTS.includes(n.t) && <ListFields n={n} refs={refs} onChange={onChange} />}
    </div>
  );
}

function ListFields({ n, refs, onChange }: { n: TNode; refs: Refs; onChange: Change }) {
  const o = n.o ?? {}, set = (v: NonNullable<TNode["o"]>) => onChange({ o: { ...o, ...v } });
  if (n.t === "marquee") return <>
    <label className="nx-field"><span>Contenu</span><select className="nx-select" value={o.feed ?? ""} onChange={(e) => set({ feed: (e.target.value || undefined) as typeof o.feed })}><option value="">Vos messages</option><option value="products">Vos produits</option><option value="promo">La promotion en cours</option><option value="reviews">Vos avis publiés</option></select></label>
    <label className="nx-field"><span>Vitesse</span><select className="nx-select" value={o.speed ?? "normal"} onChange={(e) => set({ speed: e.target.value as typeof o.speed })}><option value="lent">Lente</option><option value="normal">Normale</option><option value="rapide">Rapide</option></select></label>
    <label className="nx-check"><input type="checkbox" checked={!!o.reverse} onChange={(e) => set({ reverse: e.target.checked })} /> Défiler vers la droite</label>
  </>;
  if (n.t === "promo") return <>
    <label className="nx-field"><span>Promotion</span><select className="nx-select" value={o.promo ?? ""} onChange={(e) => set({ promo: e.target.value || undefined })}><option value="">Celle en cours, la plus proche de sa fin</option>{refs.promos.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    <label className="nx-field"><span>Affichage</span><select className="nx-select" value={o.show ?? ""} onChange={(e) => set({ show: (e.target.value || undefined) as "count" | "code" | undefined })}><option value="">Titre, message, code et compte à rebours</option><option value="count">Compte à rebours</option><option value="code">Code promo</option></select></label>
    <p className="nx-sample">Dates, remise et code se règlent dans <a href={`/b/${refs.slug}/promotions`}>Promotions</a>. La section disparaît d'elle-même à la fin.</p>
  </>;
  if (n.t === "reviews") return <>
    <label className="nx-field"><span>Avis de</span><select className="nx-select" value={o.slug ?? ""} onChange={(e) => set({ slug: e.target.value || undefined })}><option value="">Tous les produits</option>{refs.products.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}</select></label>
    <label className="nx-field"><span>Nombre d'avis</span><input className="nx-input" type="number" min={1} max={24} value={o.count ?? 3} onChange={(e) => set({ count: Math.max(1, Math.min(24, Math.trunc(Number(e.target.value)) || 1)) })} /></label>
  </>;
  if (n.t === "product") return <>
    <label className="nx-field"><span>Produit</span><select className="nx-select" value={o.slug ?? ""} onChange={(e) => set({ slug: e.target.value || undefined })}><option value="">Premier du catalogue</option>{refs.products.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}</select></label>
    <label className="nx-check"><input type="checkbox" checked={!!o.reverse} onChange={(e) => set({ reverse: e.target.checked })} /> Image à droite</label>
  </>;
  const check = (key: "carousel" | "filters" | "more" | "sort" | "total" | "excerpt", label: string) => <label className="nx-check"><input type="checkbox" checked={!!o[key]} onChange={(e) => set({ [key]: e.target.checked })} /> {label}</label>;
  const pickOne = (key: "style" | "ratio", label: string, list: [string, string][]) => <label className="nx-field"><span>{label}</span><select className="nx-select" value={o[key] ?? ""} onChange={(e) => set({ [key]: e.target.value || undefined })}>{list.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>;
  const ratios: [string, string][] = [["", n.t === "posts" ? "Sans photo" : "Par défaut"], ["1/1", "Carré"], ["4/5", "Portrait"], ["3/4", "Portrait haut"], ["3/2", "Paysage"], ["16/9", "Panoramique"]];
  const wide = o.cols ?? (n.t === "posts" ? [3, 2, 1] : n.t === "cats" ? [4, 2, 1] : [4, 2, 2]);
  return <>
    <label className="nx-field"><span>{{ products: "Nombre de produits", cats: "Nombre de catégories", posts: "Nombre d'articles" }[n.t as "products"]}</span><input className="nx-input" type="number" min={1} max={24} value={o.count ?? (n.t === "products" ? 8 : n.t === "cats" ? 4 : 3)} onChange={(e) => set({ count: Math.max(1, Math.min(24, Math.trunc(Number(e.target.value)) || 1)) })} /></label>
    {n.t === "products" && <>
      <label className="nx-field"><span>Produits affichés</span><select className="nx-select" value={o.source ?? ""} onChange={(e) => set({ source: e.target.value || undefined })}><option value="">Ordre du catalogue</option><option value="recent">Les plus récents</option><option value="best">Les mieux vendus</option><option value="auto">Catégorie de la page affichée</option><option value="sale">En promotion</option></select></label>
      <label className="nx-field"><span>Catégorie</span><select className="nx-select" value={o.category ?? ""} onChange={(e) => set({ category: e.target.value || undefined })}><option value="">Toutes</option>{refs.categories.map((c) => <option key={c.path} value={c.path}>{c.name}</option>)}</select></label>
      {pickOne("style", "Présentation", [["", "Celle de la boutique"], ["simple", "Simple"], ["card", "Encadrée"], ["overlay", "Texte sur la photo"], ["row", "Liste compacte"]])}
    </>}
    {n.t === "cats" && pickOne("style", "Présentation", [["", "Photo et nom"], ["photo", "Nom sur la photo"], ["card", "Encadrée"], ["list", "Liste"]])}
    {n.t === "posts" && <>
      <label className="nx-field"><span>Rubrique</span><select className="nx-select" value={o.category ?? ""} onChange={(e) => set({ category: e.target.value || undefined })}><option value="">Toutes</option>{refs.postCategories.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
      {pickOne("style", "Présentation", [["", "Encadrée avec extrait"], ["card", "Encadrée"], ["simple", "Simple"]])}
    </>}
    {o.style !== "row" && o.style !== "list" && pickOne("ratio", "Format des photos", ratios)}
    {o.style !== "list" && <label className="nx-field"><span>Colonnes sur ordinateur</span><input className="nx-input" type="number" min={1} max={6} value={wide[0]} onChange={(e) => { const c = Math.max(1, Math.min(6, Math.trunc(Number(e.target.value)) || 1)); set({ cols: [c, Math.min(c, wide[1]!), Math.min(c, wide[2]!)] }); }} /></label>}
    {n.t === "products" && o.style !== "row" && <>{check("carousel", "Défilement horizontal")}{check("sort", "Menu de tri")}</>}
    {n.t !== "cats" && o.style !== "row" && <>{check("filters", "Filtres par catégorie")}{check("more", "Bouton « Voir plus »")}</>}
    {n.t === "posts" && check("excerpt", "Afficher l'extrait")}
    {n.t === "cats" && check("total", "Afficher le nombre de produits")}
  </>;
}

let all: Promise<Record<string, string>> | undefined;
/** Choix d'une icône Lucide de la bibliothèque, chargée à la première ouverture. */
function IconPick({ d, label, onPick }: { d: string; label: string; onPick: (d: string) => void }) {
  const [icons, setIcons] = useState<[string, string][]>([]), [q, setQ] = useState("");
  const load = () => void (all ??= fetch("/tabula/icons.json").then((r) => r.json() as Promise<Record<string, string>>)).then((x) => setIcons(Object.entries(x)), () => { all = undefined; });
  const svg = (p: string) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={p} /></svg>;
  return (
    <details className="nx-icons" onToggle={(e) => { if (e.currentTarget.open) load(); }}>
      <summary>{svg(d)} {label} <Icon name="chevron" size={14} /></summary>
      <input className="nx-input" placeholder="Rechercher une icône" aria-label="Rechercher une icône" value={q} onChange={(e) => setQ(e.target.value)} />
      <div>{icons.filter(([k]) => k.includes(q.toLowerCase().trim().replaceAll(" ", "-"))).slice(0, 60).map(([k, p]) => <button key={k} type="button" title={k.replaceAll("-", " ")} aria-label={k.replaceAll("-", " ")} aria-pressed={p === d} onClick={() => onPick(p)}>{svg(p)}</button>)}</div>
    </details>
  );
}
