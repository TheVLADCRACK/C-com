import Link from "next/link";
import { Fragment } from "react";
import { moneyIn } from "@/lib/countries";
import { translator } from "@/lib/i18n";
import { fill, type TNode, walk } from "@/lib/tabula";
import { dateFr } from "@/lib/format";
import { currentPromo, promoLabel } from "@/lib/promo";
import { Icon } from "@/components/ui/icons";
import type { Product, Section } from "@/lib/types";
import { ContactForm } from "./contact-form";
import { Countdown, PromoCode } from "./promo";
import { Marquee } from "./marquee";
import type { SectionData } from "./sections";
import { SubscribeForm } from "./subscribe-form";
import { TbPosts, TbProduct, TbProducts, TbTabs } from "./tabula-parts";

type TabulaSection = Extract<Section, { type: "tabula" }>;
type Ctx = { base: string; data: SectionData; edit: boolean };

/** Fond uni d'une section, pour réunir deux voisines de même couleur. Une photo garde toujours ses marges. */
const ground = (n: TNode) => (n.s || n.c?.includes("tb-on-photo") ? null : (/tb-bg-\w+/.exec(n.c ?? "")?.[0] ?? "tb-bg"));

const reviewsOf = (n: TNode, data: SectionData) => data.reviews.filter((r) => !n.o?.slug || r.productSlug === n.o.slug).slice(0, n.o?.count ?? 3);
const promoOf = (n: TNode, data: SectionData) => currentPromo(data.promos.filter((p) => (n.o?.show === "count" ? p.endsAt : n.o?.show === "code" ? p.code : true)), data.now, n.o?.promo || undefined);
/** Une section de promotion ou d'avis sans rien de vrai à montrer n'apparaît pas en boutique. */
export const hasContent = (s: Section, data: SectionData) => s.type !== "tabula" || ![...walk(s.tree)].some(([n]) => (n.t === "promo" && !promoOf(n, data)) || ((n.t === "reviews" || n.o?.feed === "reviews") && !reviewsOf(n, data).length) || (n.o?.feed === "promo" && !promoOf(n, data)) || (n.o?.feed === "products" && !data.products.length));

/** Rend une suite de sections Tabula. `previous` : section affichée juste avant. */
export function TabulaView({ s, previous, ...ctx }: { s: TabulaSection; previous?: Section } & Ctx) {
  const joined = previous?.type === "tabula" && ground(previous.tree) !== null && ground(previous.tree) === ground(s.tree);
  return <div className="tb" data-section={ctx.edit ? s.id : undefined}><El n={joined ? { ...s.tree, c: `${s.tree.c} tb-flush-top` } : s.tree} path="" {...ctx} /></div>;
}

const lines = (x: string) => x.split("\n").map((l, i) => <Fragment key={i}>{i > 0 && <br />}{l}</Fragment>);
const isPlaceholder = (s?: string) => !s || s.startsWith("/tabula/");

function El({ n, path, inLink = false, ...ctx }: { n: TNode; path: string; inLink?: boolean } & Ctx) {
  if (n.off) return null;
  const { base, data, edit } = ctx, t = translator(data.dict), money = moneyIn(data.cur);
  const at = edit ? { "data-path": path } : {};
  const p = { className: n.c, id: n.i, ...at };
  const kids = (link = inLink) => n.k?.map((c, i) => <El key={i} n={c} path={path ? `${path}.${i}` : String(i)} inLink={link} {...ctx} />);
  const Tag = (n.g ?? "div") as "div";

  switch (n.t) {
    case "box": case "grid": {
      const q = { ...p, className: `tb-${n.t}-base ${n.c ?? ""}`, ...(n.s && { style: { "--tb-img": `url("${n.s}")` } as React.CSSProperties }) };
      if (n.g !== "a") return <Tag {...q}>{kids()}</Tag>;
      return inLink || !n.h ? <div {...q}>{kids()}</div> : <A h={n.h} base={base} {...q}>{kids(true)}</A>;
    }
    case "p": { const T = (n.g ?? "p") as "p"; return n.h && !inLink ? <T {...p}><A h={n.h} base={base}>{lines(fill(n.x ?? "", data.tokens))}</A></T> : <T {...p}>{lines(fill(n.x ?? "", data.tokens))}</T>; }
    case "h": { const T = (n.g ?? "h2") as "h2"; return n.h && !inLink ? <T {...p}><A h={n.h} base={base}>{lines(fill(n.x ?? "", data.tokens))}</A></T> : <T {...p}>{lines(fill(n.x ?? "", data.tokens))}</T>; }
    case "btn": return inLink || !n.h ? <span {...p}>{fill(n.x ?? "", data.tokens)}</span> : <A h={n.h} base={base} {...p}>{fill(n.x ?? "", data.tokens)}</A>;
    case "img": return <img {...p} src={n.s || undefined} alt={n.a ?? ""} loading="lazy" decoding="async" data-placeholder={isPlaceholder(n.s) || undefined} />;
    case "ico": return <svg {...p} viewBox="0 0 24 24" fill={n.f ? "currentColor" : "none"} stroke={n.f ? "none" : "currentColor"} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={n.d} /></svg>;
    case "hr": return <hr {...p} />;
    case "form": return <div {...p} className={`tb-form ${n.o?.kind ?? ""}`}>{n.o?.kind === "newsletter" ? <SubscribeForm id={`nl-${path}`} button={t("S'inscrire")} buttonClass="tb-btn" inputClass="sf-input" /> : <ContactForm />}</div>;
    case "acc": return <div {...p} className={`tb-acc ${n.c ?? ""}`}>{kids()}</div>;
    case "item": return <details {...p}>{kids()}</details>;
    case "head": return <summary {...p}>{kids()}</summary>;
    case "chev": return <span {...p} className={`tb-chev ${n.c ?? ""}`} aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg></span>;
    case "body": case "panel": return <div {...p}>{kids()}</div>;
    case "tabs": {
      const menu = n.k?.findIndex((c) => c.t === "menu") ?? 0, area = n.k?.findIndex((c) => c.t === "panels") ?? 1;
      const under = (i: number) => (n.k?.[i]?.k ?? []).map((c, j) => ({ c, j, path: `${path ? `${path}.` : ""}${i}.${j}` })).filter(({ c }) => !c.off);
      return (
        <TbTabs className={`tb-tabs-base ${n.c ?? ""}`} menuClass={n.k?.[menu]?.c} areaClass={n.k?.[area]?.c}
          tabs={under(menu).map(({ c, path: q }) => ({ c: c.c, label: c.k?.map((x, i) => <El key={i} n={{ ...x, g: "span" }} path={`${q}.${i}`} inLink {...ctx} />) }))}
          panels={under(area).map(({ c, path: q, j }) => <El key={j} n={c} path={q} {...ctx} />)} />
      );
    }
    case "products": {
      const o = n.o ?? {}, rank = (x: Product) => data.best.indexOf(x.slug);
      // « auto » : la catégorie affichée. Sur une fiche produit, le produit ouvert n'est jamais proposé.
      const category = o.category || (o.source === "auto" ? data.tokens?.chemin : "") || "";
      const all = data.products.filter((x) => x.categoryPath.startsWith(category) && x.slug !== data.current);
      const list = o.source === "sale" ? all.filter((x) => x.variants.some((v) => v.compareAt)) : o.source === "recent" ? [...all].reverse() : o.source === "best" ? [...all].sort((a, b) => rank(a) - rank(b)) : all;
      return <div {...p}><TbProducts products={list} best={data.best} o={o} categories={o.filters ? data.categories.filter((c) => !c.parentPath).map(({ path: k, name }) => ({ path: k, name })) : []} /></div>;
    }
    case "product": {
      const x = data.products.find((y) => y.slug === (n.o?.slug || data.current)) ?? data.products[0];
      return x ? <TbProduct p={x} className={`tb-product ${n.c ?? ""}`} reverse={n.o?.reverse} at={at} /> : null;
    }
    case "cats": {
      const o = n.o ?? {}, roots = data.categories.filter((c) => !c.parentPath).slice(0, o.count ?? 4);
      // Jamais plus de colonnes que de catégories : pas de case vide.
      return (
        <div {...p} className={`tb-list ${n.c ?? ""}`} style={cols((o.cols ?? [4, 2, 1]).map((c) => Math.min(c, roots.length || 1)))}>
          {roots.map((c) => {
            const inside = data.products.filter((x) => x.categoryPath.startsWith(c.path)), im = inside[0]?.images[0];
            const count = o.total && <small>{inside.length > 1 ? t("{0} produits", inside.length) : t("{0} produit", inside.length)}</small>;
            return o.style === "list"
              ? <Link key={c.path} href={`${base}/shop?categorie=${c.path}`} className="tb-catcard" data-look="list"><b>{c.name}</b>{count}<Icon name="arrowRight" size={16} /></Link>
              : <Link key={c.path} href={`${base}/shop?categorie=${c.path}`} className="tb-catcard" data-look={o.style}><span className="sf-tile" style={o.ratio ? { aspectRatio: o.ratio } : undefined}>{im && <img src={im.src} srcSet={im.srcSet} sizes="(max-width: 767px) 46vw, 300px" alt="" loading="lazy" />}</span><span><b>{c.name}</b>{count}</span></Link>;
          })}
        </div>
      );
    }
    case "marquee": {
      const o = n.o ?? {}, x = o.feed === "promo" ? promoOf(n, data) : undefined;
      const own = (edit: boolean) => (n.k ?? []).filter((c) => !c.off).map((c) => <El key={n.k!.indexOf(c)} n={c} path={`${path ? `${path}.` : ""}${n.k!.indexOf(c)}`} base={base} data={data} edit={edit} />);
      const items = o.feed === "products" ? data.products.filter((y) => y.images[0]).slice(0, 12).map((y) => <Link key={y.slug} href={`${base}/produits/${y.slug}`} className="pic"><img src={y.images[0]!.src} srcSet={y.images[0]!.srcSet} sizes="220px" alt="" loading="lazy" /><span>{y.name}</span></Link>)
        : o.feed === "reviews" ? reviewsOf({ ...n, o: { ...o, count: 12 } }, data).map((r) => <figure key={r.id} className="tb-card"><span className="stars" role="img" aria-label={t("{0} sur 5", r.rating)}>{"★".repeat(r.rating)}</span><blockquote>{r.text}</blockquote><figcaption>{r.name}{r.city && ` · ${r.city}`}</figcaption></figure>)
        : x ? [<b key="n">{x.title || x.name}</b>, <span key="r">{promoLabel(x, t, money)}</span>, ...(x.code ? [<span key="c">{t("Code")} {x.code}</span>] : []), ...(x.endsAt ? [<span key="d">{t("Jusqu'au {0}", dateFr(x.endsAt, data.dict ? "en" : "fr"))}</span>] : [])]
        : own(edit);
      if (!items.length) return edit ? <p {...p} className="tb-text">Rien à faire défiler pour l'instant.</p> : null;
      return <Marquee {...p} className={n.c} items={items} copy={o.feed ? undefined : own(false)} speed={o.speed} reverse={o.reverse} />;
    }
    case "promo": {
      const x = promoOf(n, data), show = n.o?.show;
      if (!x) return edit ? <p {...p} className="tb-text">Aucune promotion {show === "code" ? "avec code " : show === "count" ? "datée " : ""}en cours : cette section est masquée sur la boutique.</p> : null;
      return (
        <div {...p} className={`tb-promo ${n.c ?? ""}`}>
          {show !== "count" && <><p className="tb-label">{promoLabel(x, t, money)}</p><h2 className="tb-h2">{x.title || x.name}</h2>{x.message && <p className="tb-text">{x.message}</p>}</>}
          {show === "count" && <p className="tb-h4">{x.title || x.name}</p>}
          {show !== "count" && x.code && <PromoCode code={x.code} />}
          {show !== "code" && x.endsAt && <Countdown endsAt={x.endsAt} at={data.now} />}
        </div>
      );
    }
    case "reviews": {
      const list = reviewsOf(n, data);
      if (!list.length) return edit ? <p {...p} className="tb-text">Aucun avis publié pour l'instant : cette section est masquée sur la boutique.</p> : null;
      return (
        <div {...p} className={`tb-list ${n.c ?? ""}`} style={cols((n.o?.cols ?? [3, 2, 1]).map((c) => Math.min(c, list.length)))}>
          {list.map((r) => <article key={r.id} className="tb-card tb-review">
            {r.avatar && <img className="face" src={r.avatar} alt="" width={44} height={44} loading="lazy" />}
            {r.photo && <img src={r.photo} alt={t("Photo envoyée par {0}", r.name)} loading="lazy" />}
            <div className="stars" role="img" aria-label={t("{0} sur 5", r.rating)}>{"★".repeat(r.rating)}<span>{"★".repeat(5 - r.rating)}</span></div>
            <p>{r.text}</p>
            <footer>{r.name}{r.city && ` · ${r.city}`}{r.source === "Achat vérifié" && <em>{t("Achat vérifié")}</em>}<small>{data.products.find((x) => x.slug === r.productSlug)?.name}</small></footer>
          </article>)}
        </div>
      );
    }
    case "posts": return <div {...p}><TbPosts posts={data.posts} o={n.o ?? {}} base={base} /></div>;
    default: return null;
  }
}

const cols = (c: number[]) => ({ "--cols": c[0], "--cols-t": c[1], "--cols-m": c[2] }) as React.CSSProperties;

function A({ h, base, children, ...p }: { h: string; base: string; children: React.ReactNode } & React.HTMLAttributes<HTMLAnchorElement>) {
  if (h.startsWith("/")) return <Link href={`${base}${h}`} {...p}>{children}</Link>;
  return <a href={h} {...(h.startsWith("https:") && { target: "_blank", rel: "noopener noreferrer" })} {...p}>{children}</a>;
}
