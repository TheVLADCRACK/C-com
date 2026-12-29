"use client";
import Link from "next/link";
import { useId, useState } from "react";
import type { TNode } from "@/lib/tabula";
import type { Product } from "@/lib/types";
import { useStore } from "./cart";
import { offer, ProductCard, useAdd } from "./product-card";
import type { PostLite } from "./sections";

type Options = NonNullable<TNode["o"]>;
type Cat = { path: string; name: string };
const gridCols = (c: number[]) => ({ "--cols": c[0], "--cols-t": c[1], "--cols-m": c[2] }) as React.CSSProperties;
const SORTS = [["", "Notre sélection"], ["recent", "Nouveautés"], ["best", "Meilleures ventes"], ["up", "Prix croissant"], ["down", "Prix décroissant"]] as const;

function Chips({ list, value, onPick }: { list: Cat[]; value: string; onPick: (v: string) => void }) {
  const { t } = useStore();
  return list.length < 2 ? null : (
    <div className="sf-tabs" role="group" aria-label={t("Catégories")}>
      {[{ path: "", name: t("Tout") }, ...list].map((c) => <button key={c.path} type="button" aria-current={value === c.path} onClick={() => onPick(c.path)}>{c.name}</button>)}
    </div>
  );
}

export function TbProducts({ products, best, o, categories }: { products: Product[]; best: string[]; o: Options; categories: Cat[] }) {
  const { t } = useStore(), step = o.count ?? 8, [cat, setCat] = useState(""), [sort, setSort] = useState(""), [shown, setShown] = useState(step);
  const cols = o.cols ?? [4, 2, 2];
  if (!products.length) return <p className="tb-text">{t("Les produits arrivent bientôt.")}</p>;
  if (o.style === "row" || (!o.style && cols[0] === 1 && step > 1)) return <TbProductRows products={products.slice(0, step)} cols={cols} />;
  const inside = products.filter((p) => p.categoryPath.startsWith(cat)), price = (p: Product) => offer(p).min;
  const list = sort === "recent" ? [...inside].reverse() : sort === "best" ? [...inside].sort((a, b) => best.indexOf(a.slug) - best.indexOf(b.slug)) : sort ? [...inside].sort((a, b) => (price(a) - price(b)) * (sort === "up" ? 1 : -1)) : inside;
  const count = Math.max(shown, step);
  return (
    <>
      {(categories.length > 1 || o.sort) && (
        <div className="tb-bar">
          <Chips list={categories} value={cat} onPick={(v) => { setCat(v); setShown(step); }} />
          {o.sort && <label className="tb-sort">{t("Trier")}<select value={sort} onChange={(e) => setSort(e.target.value)}>{SORTS.map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}</select></label>}
        </div>
      )}
      <div className={`tb-list${o.carousel ? " carousel" : ""}`} style={gridCols(cols)}>
        {list.slice(0, count).map((p) => <ProductCard key={p.slug} p={p} look={o.style as "simple" | "card" | "overlay" | undefined} ratio={o.ratio} />)}
      </div>
      {o.more && !o.carousel && list.length > count && <button type="button" className="tb-btn tb-more" onClick={() => setShown(count + step)}>{t("Voir plus de produits")}</button>}
    </>
  );
}

/** Articles du blog, avec la photo du premier produit cité. */
export function TbPosts({ posts, o, base }: { posts: PostLite[]; o: Options; base: string }) {
  const { t } = useStore(), step = o.count ?? 3, [cat, setCat] = useState(o.category ?? ""), [shown, setShown] = useState(step);
  const cats = [...new Set(posts.map((p) => p.category))].map((c) => ({ path: c, name: c })), only = o.filters ? cat : o.category;
  const list = posts.filter((p) => !only || p.category === only), count = Math.max(shown, step);
  if (!list.length) return <p className="tb-text">{t("Les articles arrivent bientôt.")}</p>;
  return (
    <>
      {o.filters && <div className="tb-bar"><Chips list={cats} value={cat} onPick={(v) => { setCat(v); setShown(step); }} /></div>}
      <div className="tb-list" style={gridCols(o.cols ?? [3, 2, 1])}>
        {list.slice(0, count).map((x) => (
          <Link key={x.slug} href={`${base}/blog/${x.slug}`} className="tb-postcard" data-look={o.style}>
            {x.image && o.ratio && <span className="sf-tile" style={{ aspectRatio: o.ratio }}><img src={x.image.src} srcSet={x.image.srcSet} sizes="(max-width: 767px) 92vw, 400px" alt="" loading="lazy" /></span>}
            <small>{x.category} · {x.minutes} min</small><b>{x.title}</b>{(o.excerpt || !o.style) && <span className="text">{x.excerpt}</span>}
          </Link>
        ))}
      </div>
      {o.more && list.length > count && <button type="button" className="tb-btn tb-more" onClick={() => setShown(count + step)}>{t("Voir plus d'articles")}</button>}
    </>
  );
}

/** Produit vedette : photos, prix, ajout au panier. */
export function TbProduct({ p, className, reverse, at }: { p: Product; className: string; reverse?: boolean; at: Record<string, string | undefined> }) {
  const { base, t, money, buy } = useStore(), { addIt, soldOut } = useAdd(p), { min, compare } = offer(p), [i, setI] = useState(0), im = p.images[i];
  const href = `${base}/produits/${p.slug}`;
  return (
    <div className={className} data-reverse={reverse || undefined} {...at}>
      <div className="shots">
        <Link href={href} className="sf-tile" aria-label={p.name}>{im && <img src={im.src} srcSet={im.srcSet} sizes="(max-width: 767px) 92vw, 560px" alt={im.alt} width={im.width} height={im.height} loading="lazy" />}</Link>
        {p.images.length > 1 && <div className="thumbs" role="group" aria-label={t("Photos du produit")}>{p.images.slice(0, 4).map((x, k) => <button key={x.src} type="button" aria-label={t("Photo {0}", k + 1)} aria-current={k === i} onClick={() => setI(k)}><img src={x.src} alt="" loading="lazy" /></button>)}</div>}
      </div>
      <div className="text">
        <h2 className="tb-h2">{p.name}</h2>
        <p className="tb-text">{p.short}</p>
        <p className="sf-price">{money(min)}{compare && <s>{money(compare)}</s>}</p>
        <div className="acts">
          {buy.cart || soldOut ? <button type="button" className="tb-btn" disabled={soldOut} onClick={addIt}>{soldOut ? t("Épuisé") : t("Ajouter au panier")}</button> : <Link href={href} className="tb-btn">{t("Commander")}</Link>}
          <Link href={href} className="more">{t("Tous les détails")}</Link>
        </div>
      </div>
    </div>
  );
}

/** Liste compacte (colonnes étroites) : photo, nom, prix. */
function TbProductRows({ products, cols }: { products: Product[]; cols: number[] }) {
  const { base, money } = useStore();
  return (
    <div className="tb-rows tb-list" style={gridCols(cols)}>
      {products.map((p) => (
        <Link key={p.slug} href={`${base}/produits/${p.slug}`}>
          {p.images[0] ? <img src={p.images[0].src} alt="" width={56} height={56} loading="lazy" /> : <span />}
          <span><b>{p.name}</b><small>{money(Math.min(...p.variants.map((v) => v.price)))}</small></span>
        </Link>
      ))}
    </div>
  );
}

export function TbTabs({ className, menuClass, areaClass, tabs, panels }: { className: string; menuClass?: string; areaClass?: string; tabs: { c?: string; label: React.ReactNode }[]; panels: React.ReactNode[] }) {
  const [on, setOn] = useState(0);
  const id = useId();
  const move = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    const next = (on + d + tabs.length) % tabs.length;
    setOn(next);
    document.getElementById(`${id}t${next}`)?.focus();
  };
  return (
    <div className={className}>
      <div role="tablist" className={menuClass} onKeyDown={move}>
        {tabs.map((t, i) => <button key={i} type="button" role="tab" id={`${id}t${i}`} aria-controls={`${id}p${i}`} aria-selected={on === i} tabIndex={on === i ? 0 : -1} className={`${t.c ?? ""}${on === i ? " e--selected" : ""}`} onClick={() => setOn(i)}>{t.label}</button>)}
      </div>
      <div className={areaClass}>
        {panels.map((p, i) => <div key={i} role="tabpanel" id={`${id}p${i}`} aria-labelledby={`${id}t${i}`} hidden={on !== i}>{p}</div>)}
      </div>
    </div>
  );
}
