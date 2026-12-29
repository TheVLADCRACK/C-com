"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { isDark, themeVars } from "@/lib/tabula";
import type { Cur } from "@/lib/countries";
import type { Dict } from "@/lib/i18n";
import type { Promo } from "@/lib/promo";
import type { Category, Product, Section, StoreTheme, Review } from "@/lib/types";
import { useStore } from "./cart";
import { ProductCard } from "./product-card";
import { SubscribeForm } from "./subscribe-form";
import { hasContent, TabulaView } from "./tabula";

export type PostLite = { slug: string; title: string; excerpt: string; category: string; minutes: number; image: Product["images"][number] | null };
/** `best` : produits du plus au moins vendu. `current` et `tokens` : produit, catégorie ou article de la page affichée. */
export type SectionData = { products: Product[]; categories: Category[]; posts: PostLite[]; heroImage: string | null; best: string[]; promos: Promo[]; reviews: Review[]; now: number; /** Traductions (null en français) et monnaie du visiteur. */ dict: Dict | null; cur: Cur; current?: string; tokens?: Record<string, string> };
/** Contenu fonctionnel d'une page fixe, par élément. */
export type Parts = Record<string, React.ReactNode>;

export function Core({ s, parts, edit = false }: { s: Extract<Section, { type: "core" }>; parts: Parts; edit?: boolean }) {
  const x = parts[s.part];
  if (!edit) return x ? <div className="sf-core" data-bare={s.bare || undefined}>{x}</div> : null;
  return <div className="sf-core" data-bare={s.bare || undefined} data-section={s.id}>{x || <p className="sf-void">Rien à afficher ici pour cet exemple. L'élément apparaît quand il a du contenu.</p>}</div>;
}

/** Rend la liste ordonnée de sections d'une page (boutique et aperçu de l'éditeur). */
export function Sections({ sections, data, parts = {}, edit = false }: { sections: Section[]; data: SectionData; parts?: Parts; edit?: boolean }) {
  const { base } = useStore();
  const shown = sections.filter((s) => s.enabled && (edit || hasContent(s, data)));
  return <>{shown.map((s, i) => (s.type === "tabula"
    ? <TabulaView key={s.id} s={s} previous={shown[i - 1]} base={base} data={data} edit={edit} />
    : s.type === "core" ? <Core key={s.id} s={s} parts={parts} edit={edit} />
    : edit ? <div key={s.id} data-section={s.id}><SectionView s={s} data={data} /></div> : <SectionView key={s.id} s={s} data={data} />))}</>;
}

/** Message envoyé par l'éditeur à l'aperçu, et retour de l'aperçu quand on clique un élément. */
export type EditorMessage = { type: "ccom:site"; sections: Section[]; theme: StoreTheme; css: string; selected: { id: string; path: string } | null; scroll: boolean };
export type PreviewMessage = { type: "ccom:ready" } | { type: "ccom:select"; id: string; path: string };

/** Aperçu en direct : même origine uniquement. Un clic sélectionne l'élément au lieu de suivre le lien. */
export function LiveSections({ sections, data, parts }: { sections: Section[]; data: SectionData; parts: Parts }) {
  const [state, setState] = useState<{ sections: Section[]; css: string }>({ sections, css: "" });
  const [target, setTarget] = useState<{ id: string; path: string; scroll: boolean } | null>(null);

  const { setShop } = useStore();
  useEffect(() => {
    const send = (m: PreviewMessage) => window.parent.postMessage(m, window.location.origin);
    const onMsg = (e: MessageEvent<EditorMessage>) => {
      if (e.origin !== window.location.origin || e.data?.type !== "ccom:site") return;
      const shop = e.data.theme.shop ?? {};
      setState({ sections: e.data.sections, css: e.data.css });
      setShop(shop);
      setTarget(e.data.selected && { ...e.data.selected, scroll: e.data.scroll });
      const root = document.querySelector<HTMLElement>(".sf");
      for (const [k, v] of Object.entries(themeVars(e.data.theme))) root?.style.setProperty(k, String(v));
      root?.setAttribute("data-header", shop.header ?? "flottant");
      root?.setAttribute("data-look", shop.look ?? "");
      root?.setAttribute("data-heading", e.data.theme.headingFont);
      root?.toggleAttribute("data-dark", isDark(e.data.theme.colors.bg));
    };
    const onClick = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const el = e.target as HTMLElement, section = el.closest<HTMLElement>("[data-section]");
      if (section) send({ type: "ccom:select", id: section.dataset.section!, path: el.closest<HTMLElement>("[data-path]")?.dataset.path ?? "" });
    };
    window.addEventListener("message", onMsg);
    document.addEventListener("click", onClick, true);
    send({ type: "ccom:ready" });
    return () => { window.removeEventListener("message", onMsg); document.removeEventListener("click", onClick, true); };
  }, [setShop]);

  useEffect(() => {
    if (!target) return;
    const section = document.querySelector(`[data-section="${CSS.escape(target.id)}"]`);
    const el = target.path ? (section?.querySelector(`[data-path="${CSS.escape(target.path)}"]`) ?? section) : section;
    el?.setAttribute("data-selected", "");
    if (target.scroll) el?.scrollIntoView({ block: "center", behavior: "smooth" });
    return () => el?.removeAttribute("data-selected");
  }, [target, state]);

  return <><style>{state.css}</style><Sections sections={state.sections} data={data} parts={parts} edit /></>;
}

function SectionView({ s, data }: { s: Exclude<Section, { type: "tabula" | "core" }>; data: SectionData }) {
  const { base, t, money } = useStore();
  switch (s.type) {
    case "hero": {
      const p = data.products.find((x) => x.slug === s.productSlug) ?? data.products[0];
      return (
        <section className="sf-wrap sf-home-hero">
          <div>
            {s.eyebrow && <div className="sf-eyebrow">{s.eyebrow}</div>}
            <h1 className="sf-h" style={{ marginTop: 12 }}>{s.title}</h1>
            <p className="sf-muted">{s.text}</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {s.ctaLabel && <Link href={`${base}${s.ctaHref}`} className="sf-btn primary">{s.ctaLabel} <Icon name="arrowRight" size={16} /></Link>}
              {s.secondaryLabel && <Link href={`${base}${s.secondaryHref}`} className="sf-btn outline">{s.secondaryLabel}</Link>}
            </div>
          </div>
          {p?.images[0] && (
            <Link href={`${base}/produits/${p.slug}`} className="visual sf-glass" aria-label={p.name}>
              <img src={p.images[0].src} srcSet={p.images[0].srcSet} sizes="(max-width: 960px) 92vw, 540px" alt={p.images[0].alt} width={p.images[0].width} height={p.images[0].height} fetchPriority="high" />
              <span className="slats" aria-hidden="true" />
              <span className="tag sf-glass"><strong style={{ display: "block" }}>{p.name}</strong><span className="sf-muted">{t("Dès {0}", money(Math.min(...p.variants.map((v) => v.price))))}</span></span>
            </Link>
          )}
        </section>
      );
    }
    case "trust":
      return (
        <div className="sf-wrap">
          <div className="sf-trust sf-glass">
            {s.items.map((t, i) => <div key={i}><Icon name={(["cash", "truck", "shield"] as const)[i % 3]!} size={20} />{t}</div>)}
          </div>
        </div>
      );
    case "categories": {
      const roots = data.categories.filter((c) => !c.parentPath);
      return (
        <section className="sf-section">
          <div className="sf-wrap">
            <header><h2 className="sf-h">{s.title}</h2><Link href={`${base}/shop`} className="sf-link">{t("Tout voir")} <Icon name="arrowRight" size={14} /></Link></header>
            <div className="sf-cats">
              {roots.map((c) => {
                const p = data.products.find((x) => x.categoryPath.startsWith(c.path));
                return (
                  <Link key={c.path} href={`${base}/shop?categorie=${c.path}`} className="sf-cat sf-glass">
                    <h3>{c.name}</h3>
                    <p className="sf-muted">{c.description}</p>
                    <span className="sf-link">{t("Explorer")} <Icon name="arrowRight" size={14} /></span>
                    {p?.images[0] && <img src={p.images[0].src} alt="" loading="lazy" />}
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      );
    }
    case "products":
      return <ProductsSection title={s.title} tabs={s.tabs} limit={s.limit} data={data} />;
    case "banner":
      return (
        <section className="sf-section">
          <div className="sf-wrap">
            <div className="sf-band sf-dark">
              <div><h2 className="sf-h">{s.title}</h2></div>
              <div>
                <p className="sf-muted">{s.text}</p>
                {s.ctaLabel && <Link href={`${base}${s.ctaHref}`} className="sf-btn gold" style={{ marginTop: 18 }}>{s.ctaLabel} <Icon name="arrowRight" size={16} /></Link>}
              </div>
            </div>
          </div>
        </section>
      );
    case "posts":
      return data.posts.length ? (
        <section className="sf-section">
          <div className="sf-wrap">
            <header><h2 className="sf-h">{s.title}</h2><Link href={`${base}/blog`} className="sf-link">{t("Tous les articles")} <Icon name="arrowRight" size={14} /></Link></header>
            <div className="sf-posts">
              {data.posts.slice(0, 3).map((p) => (
                <Link key={p.slug} href={`${base}/blog/${p.slug}`} className="sf-post sf-glass">
                  <span className="sf-eyebrow">{p.category}</span>
                  <h3>{p.title}</h3>
                  <p className="sf-muted" style={{ fontSize: 14 }}>{p.excerpt.slice(0, 120)}…</p>
                  <footer><span className="sf-muted">{t("{0} min de lecture", p.minutes)}</span><Icon name="arrowRight" size={16} /></footer>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null;
    case "featured": {
      const p = data.products.find((x) => x.slug === s.productSlug) ?? data.products[0];
      if (!p) return null;
      const v = p.variants[0]!;
      return (
        <section className="sf-section">
          <div className="sf-wrap">
            <div className="sf-feature sf-glass">
              <Link href={`${base}/produits/${p.slug}`} className="sf-tile" aria-label={p.name}>{p.images[0] && <img src={p.images[0].src} srcSet={p.images[0].srcSet} sizes="(max-width: 760px) 92vw, 480px" alt={p.images[0].alt} loading="lazy" />}</Link>
              <div>
                {s.title && <div className="sf-eyebrow">{s.title}</div>}
                <h2 className="sf-h" style={{ marginTop: 10 }}>{p.name}</h2>
                <p className="sf-muted">{s.text || p.short}</p>
                <div className="sf-price" style={{ fontSize: 26, fontWeight: 700, margin: "14px 0" }}>{money(v.price)}</div>
                <Link href={`${base}/produits/${p.slug}`} className="sf-btn gold lg">{t("Voir le produit")} <Icon name="arrowRight" size={16} /></Link>
              </div>
            </div>
          </div>
        </section>
      );
    }
    case "imageText": {
      const p = data.products.find((x) => x.slug === s.productSlug) ?? data.products[0];
      return (
        <section className="sf-section">
          <div className="sf-wrap">
            <div className="sf-feature" data-reverse={s.reverse}>
              <div className="sf-tile sf-glass">{p?.images[1] ?? p?.images[0] ? <img src={(p.images[1] ?? p.images[0])!.src} alt={(p.images[1] ?? p.images[0])!.alt} loading="lazy" /> : null}</div>
              <div>
                <h2 className="sf-h">{s.title}</h2>
                {s.text && <p className="sf-muted" style={{ marginTop: 12 }}>{s.text}</p>}
                {s.ctaLabel && <Link href={`${base}${s.ctaHref}`} className="sf-btn primary" style={{ marginTop: 18 }}>{s.ctaLabel} <Icon name="arrowRight" size={16} /></Link>}
              </div>
            </div>
          </div>
        </section>
      );
    }
    case "richtext":
      return (
        <section className="sf-section">
          <div className="sf-wrap" style={{ maxWidth: 760, textAlign: "center" }}>
            <h2 className="sf-h">{s.title}</h2>
            {s.text && <p className="sf-muted" style={{ marginTop: 14, fontSize: 17 }}>{s.text}</p>}
          </div>
        </section>
      );
    case "faq":
      return s.items.length ? (
        <section className="sf-section">
          <div className="sf-wrap" style={{ maxWidth: 820 }}>
            <h2 className="sf-h" style={{ marginBottom: 16 }}>{s.title}</h2>
            <div className="sf-faq">{s.items.map((f) => <details key={f.q}><summary>{f.q}<Icon name="down" size={16} /></summary><p>{f.a}</p></details>)}</div>
          </div>
        </section>
      ) : null;
    case "newsletter":
      return (
        <section className="sf-section" style={{ paddingTop: 0 }}>
          <div className="sf-wrap">
            <div className="sf-band sf-dark">
              <div>
                <h2 className="sf-h">{s.title}</h2>
                <SubscribeForm id="nl-phone" button={t("Je m'inscris")} buttonClass="sf-btn gold" inputClass="sf-input" />
              </div>
              <p className="sf-muted">{s.text}</p>
            </div>
          </div>
        </section>
      );
  }
}

function ProductsSection({ title, tabs, limit, data }: { title: string; tabs: boolean; limit: number; data: SectionData }) {
  const { t } = useStore(), [cat, setCat] = useState("");
  const roots = data.categories.filter((c) => !c.parentPath);
  const list = data.products.filter((p) => !cat || p.categoryPath.startsWith(cat)).slice(0, limit);
  return (
    <section className="sf-section">
      <div className="sf-wrap">
        <header><h2 className="sf-h">{title}</h2></header>
        {tabs && (
          <div className="sf-tabs" role="tablist">
            <button role="tab" aria-current={!cat} onClick={() => setCat("")}>{t("Tout")}</button>
            {roots.map((c) => <button key={c.path} role="tab" aria-current={cat === c.path} onClick={() => setCat(c.path)}>{c.name}</button>)}
          </div>
        )}
        <div className="sf-grid">{list.map((p, i) => <ProductCard key={p.slug} p={p} priority={i < 3} />)}</div>
      </div>
    </section>
  );
}
