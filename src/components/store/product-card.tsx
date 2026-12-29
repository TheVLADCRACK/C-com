"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useContext } from "react";
import { Icon } from "@/components/ui/icons";
import type { CardStyle, Product } from "@/lib/types";
import { ShopStyleCtx, useStore } from "./cart";
import { track } from "./tracking";

/** Ajoute la première version disponible d'un produit. */
export function useAdd(p: Product) {
  const { add } = useStore(), first = p.variants.find((v) => v.available > 0) ?? p.variants[0]!;
  return { first, soldOut: p.variants.every((v) => v.available <= 0), addIt: () => { add(first.sku); track("AddToCart", { id: first.sku, name: p.name, value: first.price }); } };
}

/** Prix le plus bas, et remise réelle en pourcentage quand un ancien prix existe. */
export function offer(p: Product) {
  const min = Math.min(...p.variants.map((v) => v.price)), compare = p.variants.find((v) => v.price === min)?.compareAt ?? null;
  return { min, compare, off: compare && compare > min ? Math.round((1 - min / compare) * 100) : 0 };
}

/** Carte produit. Sans `look`, celle choisie pour toute la boutique ; par défaut, « complet » (deux boutons d'achat). */
export function ProductCard({ p, priority = false, look, ratio }: { p: Product; priority?: boolean; look?: CardStyle; ratio?: string }) {
  const { base, t, money, buy } = useStore(), shop = useContext(ShopStyleCtx), router = useRouter();
  const { first, soldOut, addIt } = useAdd(p), { min, compare, off } = offer(p);
  const style = look ?? shop.card ?? "complet", href = `${base}/produits/${p.slug}`, img = p.images[0], second = shop.hover ? p.images[1] : undefined;
  return (
    <article className="sf-card" data-card={style}>
      <div className="media">
        <Link href={href} className="sf-tile" aria-label={p.name} style={ratio ? { aspectRatio: ratio } : undefined}>
          {img && <img src={img.src} srcSet={img.srcSet} sizes="(max-width: 520px) 46vw, (max-width: 960px) 46vw, 300px" alt={img.alt} width={img.width} height={img.height} loading={priority ? "eager" : "lazy"} />}
          {second && <img className="second" src={second.src} srcSet={second.srcSet} sizes="300px" alt="" loading="lazy" />}
          {(soldOut || off > 0 || p.tag) && <span className={`sf-chip${soldOut ? " dark" : ""}`}>{soldOut ? t("Épuisé") : off > 0 ? `−${off} %` : p.tag}</span>}
        </Link>
        {style !== "complet" && buy.cart && !soldOut && <button type="button" className="quick" aria-label={t("Ajouter {0} au panier", p.name)} onClick={addIt}><Icon name="plus" size={18} /></button>}
      </div>
      <div className="body">
        <h3><Link href={href}>{p.name}</Link></h3>
        <div className="meta">
          {style === "complet" && <small>{soldOut ? t("Bientôt de retour") : p.variants.length > 1 ? t("{0} versions · en stock", p.variants.length) : t("En stock")}</small>}
          <span className="sf-price">{p.variants.some((v) => v.price !== min) && <span style={{ fontWeight: 500, fontSize: 12, color: "var(--muted)" }}>{t("dès")} </span>}{money(min)}{compare && <s>{money(compare)}</s>}</span>
        </div>
      </div>
      {style === "complet" && (
        <div className="buttons">
          {buy.cart && <button className="sf-btn light" disabled={soldOut} onClick={addIt}>{t("Ajouter")}</button>}
          {(buy.direct || !buy.cart) && <button className="sf-btn primary" disabled={soldOut} onClick={() => router.push(buy.direct && !buy.quick ? `${base}/commande?article=${encodeURIComponent(first.sku)}&qte=1` : href)}>{t(buy.direct && !buy.quick ? "Acheter" : "Commander")}</button>}
        </div>
      )}
    </article>
  );
}
