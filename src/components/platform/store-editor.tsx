"use client";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { EditorMessage, PreviewMessage } from "@/components/store/sections";
import { Icon } from "@/components/ui/icons";
import { storeHost } from "@/lib/site";
import { at, buildTheme, duplicate, edit, PALETTES, personalize, type TabulaBlock, toReview, type TNode, type Typo, typoOf } from "@/lib/tabula";
import { addNode, blankSection, ELEMENTS, GROUNDS, moveNode, swapClass } from "@/lib/elements";
import { part, TEMPLATES } from "@/lib/templates";
import { READY } from "@/lib/ready";
import { applyTheme, THEMES } from "@/lib/themes";
import type { Section, ShopStyle, StoreTheme } from "@/lib/types";
import { publishSite } from "@/server/actions/site";
import { LEGACY, LegacyFields } from "./legacy-fields";
import { editable, NodeFields, type Refs } from "./node-fields";

type Entry = { id: string; cat: string; title: string; tags: string; tone: string };
type State = { sections: Section[]; theme: StoreTheme };
type Pick = { id: string; path: string };
type Model = { id: string; label: string; /** Vignette : le modèle remplace la page. */ thumb?: string; blocks: { id: string; title: string }[] };
const nameOf = (s: Section, page: string) => (s.type === "tabula" ? s.name : s.type === "core" ? (TEMPLATES[page]?.parts[s.part] ?? s.part) : LEGACY[s.type].label);

export function StoreEditor({ page, pages, live, initial, contact, cats, library, models, match, preview, ...refs }: Refs & {
  page: string; pages: { slug: string; title: string }[]; live: boolean; initial: State;
  contact: { name: string; phone: string; email: string; hours: string }; cats: [string, string][]; library: Entry[];
  /** Modèles de page complets, titre assorti à l'accueil, et adresse montrée dans l'aperçu (null : rien à montrer encore). */
  models: Model[]; match?: string; preview: string | null;
}) {
  const { slug } = refs, router = useRouter(), template = TEMPLATES[page];
  const [{ sections, theme }, setState] = useState(initial);
  const [past, setPast] = useState<State[]>([]), [future, setFuture] = useState<State[]>([]);
  const [saved, setSaved] = useState(initial), [css, setCss] = useState("");
  const [pick, setPick] = useState<Pick | null>(null), [scroll, setScroll] = useState(false);
  const [tab, setTab] = useState<"sections" | "add" | "style">("sections"), [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null), [busy, start] = useTransition();
  const [drag, setDrag] = useState<string | null>(null);
  const frame = useRef<HTMLIFrameElement>(null), panel = useRef<HTMLDivElement>(null), last = useRef({ key: "", at: 0 });
  const dirty = sections !== saved.sections || theme !== saved.theme;
  const current = sections.find((s) => s.id === pick?.id), node = current?.type === "tabula" ? at(current.tree, pick!.path) : undefined;
  const review = useMemo(() => sections.flatMap((s) => (s.type === "tabula" && s.enabled ? toReview(s.tree).map(([, path]) => ({ id: s.id, path })) : [])), [sections]);

  /** Un changement. La frappe continue dans un même champ (`key`) forme une seule étape d'annulation. */
  const change = (next: Partial<State>, key = "") => {
    const now = Date.now(), same = key && last.current.key === key && now - last.current.at < 1500;
    last.current = { key, at: now };
    if (!same) setPast((p) => [...p.slice(-49), { sections, theme }]);
    setFuture([]); setMsg(null);
    setState({ sections, theme, ...next });
  };
  const travel = (from: State[], setFrom: typeof setPast, setTo: typeof setPast) => {
    const s = from.at(-1);
    if (!s) return;
    setFrom(from.slice(0, -1)); setTo((x) => [...x, { sections, theme }]); setState(s); last.current.key = "";
  };
  const patch = (id: string, fn: (s: Section) => Section, key = "") => change({ sections: sections.map((s) => (s.id === id ? fn(s) : s)) }, key);
  const tree = (fn: (t: TNode) => TNode, key = "") => { if (pick) patch(pick.id, (s) => (s.type === "tabula" ? { ...s, tree: fn(s.tree) } : s), key); };
  const move = (id: string, to: number) => {
    const from = sections.findIndex((s) => s.id === id), next = [...sections];
    if (to < 0 || to >= next.length || from === to) return;
    next.splice(to, 0, next.splice(from, 1)[0]!);
    change({ sections: next }, `move:${id}`);
  };
  const select = (p: Pick | null, scrollTo = true) => { setPick(p); setScroll(scrollTo); if (p) setTab("sections"); panel.current?.scrollTo({ top: 0 }); };

  const post = useRef(() => {});
  useEffect(() => {
    post.current = () => frame.current?.contentWindow?.postMessage({ type: "ccom:site", sections, theme, css, selected: pick, scroll } satisfies EditorMessage, window.location.origin);
    post.current();
  }, [sections, theme, css, pick, scroll]);
  useEffect(() => {
    const on = (e: MessageEvent<PreviewMessage>) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === "ccom:ready") post.current();
      if (e.data?.type === "ccom:select") { setPick({ id: e.data.id, path: e.data.path }); setScroll(false); setTab("sections"); panel.current?.scrollTo({ top: 0 }); }
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stop);
    return () => window.removeEventListener("beforeunload", stop);
  }, [dirty]);

  const insert = (added: Section[]) => {
    const i = sections.findIndex((s) => s.id === pick?.id), next = [...sections];
    next.splice(i < 0 ? next.length : i + 1, 0, ...added);
    change({ sections: next });
    select({ id: added[0]!.id, path: "" });
  };
  const load = async (list: { id: string; title: string }[]): Promise<Section[] | null> => {
    const blocks = await Promise.all(list.map((e) => READY.find((r) => r.id === e.id) ? Promise.resolve({ tree: structuredClone(READY.find((r) => r.id === e.id)!.tree), css: "" }) : fetch(`/api/tabula/${e.id}`).then((r) => (r.ok ? (r.json() as Promise<TabulaBlock>) : null), () => null)));
    if (blocks.some((b) => !b)) { setMsg({ ok: false, text: "Section non chargée. Réessayez." }); return null; }
    const got = blocks as TabulaBlock[];
    setCss((c) => got.reduce((x, b) => (x.includes(b.css) ? x : x + b.css), c));
    return got.map((b, i) => ({ id: crypto.randomUUID().slice(0, 8), type: "tabula", enabled: true, block: list[i]!.id, name: list[i]!.title, tree: personalize(b.tree, contact) }));
  };
  const add = async (list: { id: string; title: string }[]) => { const got = await load(list); if (got) insert(got); };
  /** Remplace toute la page par un modèle. Annulable. */
  const replace = async (list: { id: string; title: string }[]) => { const got = await load(list); if (got) { change({ sections: got }); setPick(null); setTab("sections"); } };
  const blank = () => insert([{ id: crypto.randomUUID().slice(0, 8), type: "tabula", enabled: true, block: "libre", name: "Section libre", tree: blankSection() }]);
  /** Remplace les sections de l'accueil par celles d'un thème. Annulable. */
  const rebuild = async (id: string) => {
    const t = THEMES.find((x) => x.id === id)!, got = await load(t.home.map((b) => ({ id: b, title: library.find((e) => e.id === b)?.title ?? "Section" })));
    if (got) { change({ sections: got, theme: applyTheme(t, theme.shop) }); setPick(null); }
  };
  const place = (kind: string) => {
    if (current?.type !== "tabula") return;
    const r = addNode(current.tree, pick!.path, ELEMENTS[kind]!.make());
    patch(current.id, (s) => ({ ...s, tree: r.tree }) as Section); select({ id: current.id, path: r.path });
  };
  const shift = (by: 1 | -1) => {
    const r = current?.type === "tabula" && moveNode(current.tree, pick!.path, by);
    if (r) { patch(current.id, (s) => ({ ...s, tree: r.tree }) as Section); select({ id: current.id, path: r.path }); }
  };
  const missing = Object.keys(template?.parts ?? {}).filter((k) => !sections.some((s) => s.type === "core" && s.part === k));
  const fixed = (s: Section) => s.type === "core" && s.part === template?.main;
  const publish = () => start(async () => {
    const sent = { sections, theme };
    const r = await publishSite(slug, page, sent).catch(() => ({ ok: false as const, error: "Connexion interrompue. Vos modifications sont toujours là, réessayez." }));
    if (r.ok) setSaved(sent);
    setMsg({ ok: r.ok, text: r.ok ? (r.message ?? "Publié.") : r.error });
  });
  const openPage = (p: string) => { if (!dirty || window.confirm("Quitter cette page sans publier vos modifications ?")) router.push(`/b/${slug}/editeur${p ? `?page=${p}` : ""}`); };

  const parent = pick?.path ? pick.path.split(".").slice(0, -1).join(".") : null;
  return (
    <div className="nx-studio">
      <header>
        <select className="nx-select" aria-label="Page à modifier" value={page} onChange={(e) => openPage(e.target.value)}><option value="">Accueil</option><optgroup label="Pages de vente">{Object.entries(TEMPLATES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</optgroup>{pages.length > 0 && <optgroup label="Autres pages">{pages.map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}</optgroup>}</select>
        <button type="button" className="nx-btn icon" aria-label="Annuler" disabled={!past.length} onClick={() => travel(past, setPast, setFuture)}><Icon name="undo" size={16} /></button>
        <button type="button" className="nx-btn icon" aria-label="Rétablir" disabled={!future.length} onClick={() => travel(future, setFuture, setPast)}><Icon name="redo" size={16} /></button>
        <div className="nx-segment" role="group" aria-label="Taille de l'aperçu">
          <button type="button" aria-current={device === "desktop"} aria-label="Ordinateur" onClick={() => setDevice("desktop")}><Icon name="monitor" size={16} /></button>
          <button type="button" aria-current={device === "mobile"} aria-label="Téléphone" onClick={() => setDevice("mobile")}><Icon name="mobile" size={16} /></button>
        </div>
        <span className="end">
          {msg && <small role={msg.ok ? "status" : "alert"} style={{ color: `var(--nx-${msg.ok ? "green" : "red"})` }}>{msg.text}</small>}
          {review.length > 0 && <button type="button" className="nx-btn sm" onClick={() => select(review.find((r) => r.id !== pick?.id || r.path !== pick.path) ?? review[0]!)}>{review.length} texte{review.length > 1 ? "s" : ""} d'exemple</button>}
          {preview !== null && !["_introuvable", "_confirmation"].includes(page) && <a className="nx-btn icon" href={`/s/${slug}${preview}`} target="_blank" rel="noopener" aria-label={`Ouvrir ${storeHost(slug)}`}><Icon name="external" size={16} /></a>}
          <button type="button" className="nx-btn dark" disabled={!dirty || busy} onClick={publish}>{busy ? "Enregistrement…" : live ? "Publier" : "Enregistrer"}</button>
        </span>
      </header>
      <div className="nx-panel side" ref={panel}>
        {current && tab === "sections" ? (
          <div className="nx-grid">
            <div className="bar">
              <button type="button" className="nx-btn sm" onClick={() => select(null)}><Icon name="arrowLeft" size={14} /> Sections</button>
              <button type="button" className="nx-btn sm" onClick={() => setTab("add")}><Icon name="plus" size={14} /> Section après</button>
              {parent !== null && <button type="button" className="nx-btn sm" onClick={() => select({ id: current.id, path: parent })}><Icon name="up" size={14} /> Bloc parent</button>}
            </div>
            <strong style={{ fontSize: 16 }}>{pick!.path && node ? (node.n ?? nameOf(current, page)) : nameOf(current, page)}</strong>
            {pick!.path && node ? (
              <div className="bar">
                <button type="button" className="nx-btn sm icon" aria-label="Monter dans le bloc" onClick={() => shift(-1)}><Icon name="up" size={14} /></button>
                <button type="button" className="nx-btn sm icon" aria-label="Descendre dans le bloc" onClick={() => shift(1)}><Icon name="down" size={14} /></button>
                <button type="button" className="nx-btn sm" onClick={() => tree((t) => duplicate(t, pick!.path))}><Icon name="copy" size={14} /> Dupliquer</button>
                <button type="button" className="nx-btn sm danger" onClick={() => { tree((t) => edit(t, pick!.path, () => null)); select({ id: current.id, path: parent ?? "" }, false); }}><Icon name="trash" size={14} /> Retirer</button>
              </div>
            ) : (
              <div className="bar">
                {!fixed(current) && <button type="button" className="nx-btn sm" onClick={() => patch(current.id, (s) => ({ ...s, enabled: !s.enabled }))}><Icon name={current.enabled ? "eyeOff" : "eye"} size={14} /> {current.enabled ? "Masquer" : "Afficher"}</button>}
                {current.type !== "core" && <button type="button" className="nx-btn sm" onClick={() => { const id = crypto.randomUUID().slice(0, 8), i = sections.indexOf(current); change({ sections: [...sections.slice(0, i + 1), { ...structuredClone(current), id }, ...sections.slice(i + 1)] }); select({ id, path: "" }); }}><Icon name="copy" size={14} /> Dupliquer</button>}
                {!fixed(current) && <button type="button" className="nx-btn sm danger" style={{ marginLeft: "auto" }} onClick={() => { change({ sections: sections.filter((s) => s.id !== current.id) }); select(null); }}><Icon name="trash" size={14} /> Supprimer</button>}
              </div>
            )}
            {current.type === "tabula" ? (node && <>
              <select className="nx-select" aria-label="Ajouter un élément" value="" onChange={(e) => place(e.target.value)}><option value="">Ajouter un élément…</option>{Object.entries(ELEMENTS).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}</select>
              {!pick!.path && <SectionLook n={node} onChange={(c) => tree((t) => ({ ...t, c }))} />}
              <NodeFields root={node} path={pick!.path} refs={refs} onChange={(path, p) => tree((t) => edit(t, path, (x) => ({ ...x, ...p })), `${current.id}:${path}:${Object.keys(p)[0]}`)} />
              {!editable(node) && !node.k?.length && <p className="nx-sample">Rien à remplir ici : cliquez un texte ou une image dans l'aperçu.</p>}
            </>) : current.type === "core" ? <>
              {(current.part === "page" || current.part === "achat") && page !== "_produit" && <label className="nx-check"><input type="checkbox" checked={!!current.bare} onChange={(e) => patch(current.id, (s) => ({ ...s, bare: e.target.checked }) as Section)} /> Masquer son titre, car une section en affiche déjà un</label>}
              <p className="nx-sample">{fixed(current) ? "Indispensable à la page : vous pouvez le déplacer et l'entourer de sections." : "Rempli par vos données. Vous pouvez le déplacer, le masquer ou le retirer."}</p>
              {page === "_produit" && <a className="nx-btn sm" href={`/b/${slug}/editeur/produit`}>Boutons d'achat et garanties</a>}
            </> : <LegacyFields key={current.id} s={current} products={refs.products} onChange={(p) => patch(current.id, (s) => ({ ...s, ...p }) as Section, `${current.id}:${Object.keys(p)[0]}`)} />}
          </div>
        ) : <>
          <div className="nx-segment" role="group" aria-label="Panneau">
            {([["sections", "Sections"], ["add", "Ajouter"], ["style", "Style"]] as const).map(([k, l]) => <button key={k} type="button" aria-current={tab === k} onClick={() => setTab(k)}>{l}</button>)}
          </div>
          {tab === "sections" && <ol className="rows">
            {sections.map((s, i) => (
              <li key={s.id} draggable data-off={!s.enabled} data-drag={drag === s.id} onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; setDrag(s.id); }} onDragEnd={() => setDrag(null)} onDragOver={(e) => e.preventDefault()} onDragEnter={() => { if (drag && drag !== s.id) move(drag, i); }}>
                <Icon name="grip" size={14} />
                <button type="button" className="name" onClick={() => select({ id: s.id, path: "" })}>{nameOf(s, page)}{!s.enabled && <small>Masquée</small>}</button>
                <button type="button" className="nx-btn sm icon" disabled={i === 0} aria-label={`Monter ${nameOf(s, page)}`} onClick={() => move(s.id, i - 1)}><Icon name="up" size={14} /></button>
                <button type="button" className="nx-btn sm icon" disabled={i === sections.length - 1} aria-label={`Descendre ${nameOf(s, page)}`} onClick={() => move(s.id, i + 1)}><Icon name="down" size={14} /></button>
              </li>
            ))}
            {!sections.length && <div className="nx-empty" style={{ padding: "20px 0" }}><strong>Page vide.</strong><p>Choisissez une première section dans la bibliothèque.</p></div>}
            <button type="button" className="nx-btn" onClick={() => setTab("add")}><Icon name="plus" size={16} /> Ajouter une section</button>
          </ol>}
          {tab === "add" && <Library cats={cats} library={library} models={models} onModel={template ? replace : add} match={match} parts={missing.map((k) => [k, template!.parts[k]!])} onPart={(k) => insert([part(k)])} onAdd={add} onBlank={blank} />}
          {tab === "style" && <Style theme={theme} onChange={(t, key) => change({ theme: t }, key)} onHome={page ? undefined : rebuild} />}
        </>}
      </div>
      <div className="view" data-device={device}>{preview === null ? <div className="nx-empty"><strong>Rien à montrer pour le moment.</strong><p>{page === "_article" ? "Publiez un premier article" : "Ajoutez un premier produit"} pour composer cette page.</p></div> : <iframe ref={frame} src={`/s/${slug}${preview ?? ""}${preview?.includes("?") ? "&" : "?"}apercu=1`} title="Aperçu de la page" />}</div>
      <datalist id="nx-links"><option value="/">Accueil</option><option value="/shop">Boutique</option><option value="/contact">Contact</option><option value="/blog">Blog</option><option value="/suivi-commande">Suivi de commande</option>{pages.map((p) => <option key={p.slug} value={`/${p.slug}`}>{p.title}</option>)}{refs.products.map((p) => <option key={p.slug} value={`/produits/${p.slug}`}>{p.name}</option>)}</datalist>
    </div>
  );
}

function Library({ cats, library, models, onModel, match, parts, onPart, onAdd, onBlank }: { cats: [string, string][]; library: Entry[]; models: Model[]; onModel: (e: { id: string; title: string }[]) => Promise<void>; match?: string; parts: [string, string][]; onPart: (k: string) => void; onAdd: (e: { id: string; title: string }[]) => Promise<void>; onBlank: () => void }) {
  const [cat, setCat] = useState(cats[0]![0]), [text, setText] = useState(""), [busy, setBusy] = useState("");
  const q = useDeferredValue(text.trim().toLowerCase());
  const list = library.filter((e) => (q ? `${e.title} ${e.tags}`.toLowerCase().includes(q) : e.cat === cat)).sort((a, b) => Number(b.id === match) - Number(a.id === match));
  const run = (id: string, e: { id: string; title: string }[]) => { setBusy(id); void onAdd(e).finally(() => setBusy("")); };
  const model = (m: Model) => { setBusy(m.id); void onModel(m.blocks).finally(() => setBusy("")); };
  return (
    <div className="nx-grid lib">
      <div className="bar"><button type="button" className="nx-btn sm" onClick={onBlank}><Icon name="plus" size={14} /> Section vide</button></div>
      {parts.length > 0 && <div className="nx-field"><span>Éléments retirés de cette page</span><div className="bar">{parts.map(([k, l]) => <button key={k} type="button" className="nx-btn sm" onClick={() => onPart(k)}><Icon name="plus" size={14} /> {l}</button>)}</div></div>}
      {models.some((m) => m.thumb) ? <details className="nx-models" open><summary>Modèles de page ({models.length})</summary><p className="nx-sample">Un modèle remplace les sections de la page. « Annuler » les remet.</p>{models.map((m) => <button key={m.id} type="button" className="block" disabled={!!busy} aria-busy={busy === m.id} onClick={() => model(m)}><img src={`/tabula/thumbs/${m.thumb}.webp`} alt="" loading="lazy" /><span>{busy === m.id ? "Chargement…" : m.label}</span></button>)}</details> : models.length > 0 && <label className="nx-field"><span>Partir d'une page complète</span><select className="nx-select" value="" disabled={!!busy} onChange={(e) => { const m = models.find((x) => x.id === e.target.value); if (m) model(m); }}><option value="">{busy && models.some((m) => m.id === busy) ? "Ajout…" : "Choisir un modèle"}</option>{models.map((m) => <option key={m.id} value={m.id}>{m.label} ({m.blocks.length} sections)</option>)}</select></label>}
      <input className="nx-input" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={`Chercher parmi ${library.length} sections`} aria-label="Chercher une section" />
      {!q && <select className="nx-select" aria-label="Catégorie" value={cat} onChange={(e) => setCat(e.target.value)}>{cats.map(([k, l]) => <option key={k} value={k}>{l} ({library.filter((e) => e.cat === k).length})</option>)}</select>}
      {list.slice(0, 60).map((e) => <button key={e.id} type="button" className="block" disabled={!!busy} aria-busy={busy === e.id} onClick={() => run(e.id, [e])}><img src={`/tabula/thumbs/${e.id}.webp`} alt="" loading="lazy" /><span>{busy === e.id ? "Ajout…" : e.title}{e.id === match && <small>Assortie à l'accueil</small>}</span></button>)}
      {!list.length && <p className="nx-sample">Aucune section pour « {text} ».</p>}
    </div>
  );
}

const MODES = [["light", "Claire"], ["contraste", "Contrastée"], ["sombre", "Sombre"]] as const, RADII = [["aucun", "Droits"], ["doux", "Doux"], ["rond", "Ronds"]] as const, FONTS: [Typo, string][] = [["moderne", "Moderne"], ["epure", "Épurée"], ["geometrique", "Géométrique"], ["affiche", "Affiche, en capitales"], ["editorial", "Éditoriale"]];
const HEADERS = [["flottant", "Flottant"], ["plein", "Pleine largeur"], ["transparent", "Transparent"]] as const;
const CARDS = [["complet", "Deux boutons d'achat"], ["simple", "Simple"], ["card", "Encadrée"], ["overlay", "Texte sur la photo"]] as const;
const COLORS: [keyof StoreTheme["colors"], string][] = [["accent", "Principale"], ["accentSoft", "Secondaire"], ["bg", "Fond"], ["ink", "Texte"], ["night", "Sections sombres"]];

/** Fond, hauteur et alignement d'une section. Une section posée sur une photo garde son fond. */
function SectionLook({ n, onChange }: { n: TNode; onChange: (c: string) => void }) {
  const has = (c: string) => (n.c ?? "").split(" ").includes(c), grounds = GROUNDS.map(([k]) => k);
  return <>
    {!n.s && !has("tb-on-photo") && <label className="nx-field"><span>Fond</span><select className="nx-select" value={grounds.find((g) => g && has(g)) ?? ""} onChange={(e) => onChange(swapClass(n.c, grounds, e.target.value))}>{GROUNDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>}
    <label className="nx-check"><input type="checkbox" checked={has("tb-section-tight")} onChange={(e) => onChange(swapClass(n.c, ["tb-section-tight"], e.target.checked ? "tb-section-tight" : ""))} /> Marges réduites</label>
    <label className="nx-check"><input type="checkbox" checked={has("tb-center")} onChange={(e) => onChange(swapClass(n.c, ["tb-center"], e.target.checked ? "tb-center" : ""))} /> Contenu centré</label>
  </>;
}

/** Liens de l'en-tête. Sans lien réglé, la boutique affiche Accueil, Shop et Blog. */
function Menu({ items, onChange }: { items: NonNullable<ShopStyle["menu"]>; onChange: (m: NonNullable<ShopStyle["menu"]>, key?: string) => void }) {
  const set = (i: number, p: Partial<{ label: string; href: string }>) => onChange(items.map((x, j) => (j === i ? { ...x, ...p } : x)), `menu:${i}`);
  return (
    <div className="nx-field"><span>Menu</span>
      {items.map((l, i) => (
        <div key={i} className="nx-menurow">
          <input className="nx-input" aria-label={`Nom du lien ${i + 1}`} maxLength={30} value={l.label} onChange={(e) => set(i, { label: e.target.value })} />
          <input className="nx-input" aria-label={`Adresse du lien ${i + 1}`} list="nx-links" value={l.href} onChange={(e) => set(i, { href: e.target.value })} />
          <button type="button" className="nx-btn sm icon" aria-label={`Retirer ${l.label}`} onClick={() => onChange(items.filter((_, j) => j !== i))}><Icon name="x" size={14} /></button>
        </div>
      ))}
      {items.length < 8 && <button type="button" className="nx-btn sm" onClick={() => onChange([...(items.length ? items : [{ label: "Accueil", href: "/" }, { label: "Boutique", href: "/shop" }, { label: "Blog", href: "/blog" }]), ...(items.length ? [{ label: "Lien", href: "/contact" }] : [])])}><Icon name="plus" size={14} /> {items.length ? "Ajouter un lien" : "Personnaliser le menu"}</button>}
    </div>
  );
}

function Style({ theme, onChange, onHome }: { theme: StoreTheme; onChange: (t: StoreTheme, key?: string) => void; onHome?: (id: string) => Promise<void> }) {
  const [chosen, setChosen] = useState(""), [busy, setBusy] = useState(false);
  const st = theme.style ?? { mode: "contraste", radius: "rond" }, c = theme.colors;
  const shop = theme.shop ?? {}, setShop = (p: ShopStyle, key?: string) => onChange({ ...theme, shop: { ...shop, ...p } }, key);
  const build = (...a: Parameters<typeof buildTheme>): StoreTheme => ({ ...buildTheme(...a), ...(theme.shop && { shop: theme.shop }) });
  const palette = PALETTES.find((p) => p.accent === c.accent) ?? { accent: c.accent, accent2: c.accentSoft };
  const choice = <T extends string>(label: string, list: readonly (readonly [T, string])[], value: T, set: (v: T) => StoreTheme) => (
    <div className="nx-field"><span>{label}</span><div className="nx-segment" role="group" aria-label={label}>{list.map(([k, l]) => <button key={k} type="button" aria-current={value === k} onClick={() => onChange(set(k))}>{l}</button>)}</div></div>
  );
  return (
    <div className="nx-grid">
      <div className="nx-field"><span>Thème</span>
        <div className="nx-themes">{THEMES.map((t) => <button key={t.id} type="button" aria-pressed={chosen === t.id} onClick={() => { setChosen(t.id); onChange(applyTheme(t, theme.shop)); }}><img src={`/tabula/thumbs/${t.home[0]}.webp`} alt="" loading="lazy" /><b>{t.label}</b></button>)}</div>
        {chosen && onHome && <button type="button" className="nx-btn sm" disabled={busy} onClick={() => { setBusy(true); void onHome(chosen).finally(() => setBusy(false)); }}>{busy ? "Chargement…" : "Remplacer l'accueil par ses sections"}</button>}
      </div>
      <div className="nx-field"><span>Palette</span><div className="nx-palettes">{PALETTES.map((p) => <button key={p.id} type="button" aria-pressed={p.accent === c.accent} onClick={() => onChange(build(p, st.mode, st.radius, typoOf(theme)))}><i style={{ background: `linear-gradient(90deg, ${p.accent} 0 50%, ${p.accent2} 50% 75%, ${p.paper ?? "#fff"} 75%)` }} />{p.label}</button>)}</div></div>
      {choice("Ambiance", MODES, st.mode, (m) => build(palette, m, st.radius, typoOf(theme)))}
      <label className="nx-field"><span>Titres</span><select className="nx-select" value={typoOf(theme)} onChange={(e) => { const typo = e.target.value as Typo; onChange({ ...theme, headingFont: typo === "editorial" ? "serif" : "sans", style: { ...st, typo } }); }}>{FONTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      {choice("Angles", RADII, st.radius, (r) => ({ ...theme, style: { ...st, radius: r } }))}
      {choice("En-tête", HEADERS, shop.header ?? "flottant", (h) => ({ ...theme, shop: { ...shop, header: h } }))}
      <Menu items={shop.menu ?? []} onChange={(menu, key) => setShop({ menu: menu.length ? menu : undefined }, key)} />
      {choice("Panier, commande et fiches", [["tabula", "Comme les sections"], ["verre", "Effet de verre"]] as const, shop.look ?? "verre", (l) => ({ ...theme, shop: { ...shop, look: l === "tabula" ? l : undefined } }))}
      <label className="nx-field"><span>Barre d'annonce</span><input className="nx-input" maxLength={300} value={shop.announce ?? ""} placeholder="Vide : pas de barre" onChange={(e) => setShop({ announce: e.target.value }, "announce")} /></label>
      {shop.announce && <label className="nx-check"><input type="checkbox" checked={!!shop.announceMove} onChange={(e) => setShop({ announceMove: e.target.checked })} /> Faire défiler l'annonce (séparez plusieurs messages par « | »)</label>}
      {shop.announce && <label className="nx-field"><span>Lien de la barre</span><input className="nx-input" list="nx-links" value={shop.announceHref ?? ""} placeholder="Facultatif" onChange={(e) => setShop({ announceHref: e.target.value }, "announceHref")} /></label>}
      <label className="nx-field"><span>Cartes produit</span><select className="nx-select" value={shop.card ?? "complet"} onChange={(e) => setShop({ card: e.target.value as ShopStyle["card"] })}>{CARDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <label className="nx-check"><input type="checkbox" checked={!!shop.hover} onChange={(e) => setShop({ hover: e.target.checked })} /> Deuxième photo au survol</label>
      <label className="nx-check"><input type="checkbox" checked={shop.drawer !== false} onChange={(e) => setShop({ drawer: e.target.checked })} /> Ouvrir le panier à chaque ajout</label>
      <details><summary style={{ cursor: "pointer", fontWeight: 500 }}>Couleurs précises</summary>
        <div className="nx-grid" style={{ marginTop: 14, gap: 10 }}>{COLORS.map(([k, l]) => <label key={k} className="nx-swatch"><input type="color" value={c[k]} onChange={(e) => onChange({ ...theme, style: st, colors: { ...c, [k]: e.target.value } }, k)} /><span style={{ flex: 1 }}>{l}</span><span className="mono" style={{ color: "var(--nx-muted)", fontSize: 12.5 }}>{c[k]}</span></label>)}</div>
      </details>
    </div>
  );
}
