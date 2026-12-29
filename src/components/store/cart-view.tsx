"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/ui/icons";
import { inCur, lineIn, localTotal } from "@/lib/countries";
import { MAX_QTY } from "@/lib/promo";
import { useStore } from "./cart";
import { DealRow, GiftRow, PromoField, useDeal } from "./promo";

function CartLines() {
  const { base, lines, set, t, money, cur } = useStore();
  return lines.map((l) => (
    <div className="sf-line" key={l.sku}>
      {l.image ? <img src={l.image} alt="" /> : <span />}
      <div>
        <Link href={`${base}/produits/${l.productSlug}`} style={{ fontWeight: 600 }}>{l.productName}</Link>
        <div className="sf-muted" style={{ fontSize: 13 }}>{l.variantTitle} · {money(l.price)}</div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 8 }}>
          <div className="sf-qty" role="group" aria-label={t("Quantité de {0}", l.productName)}>
            <button onClick={() => set(l.sku, l.qty - 1)} aria-label={t("Diminuer")}>−</button>
            <span>{l.qty}</span>
            <button onClick={() => set(l.sku, l.qty + 1)} aria-label={t("Augmenter")} disabled={l.qty >= Math.min(l.available, MAX_QTY)}>+</button>
          </div>
          <button className="sf-btn sm outline" onClick={() => set(l.sku, 0)}>{t("Retirer")}</button>
        </div>
      </div>
      <strong className="sf-price">{lineIn(l.price, l.qty, cur)}</strong>
    </div>
  ));
}

/** Un seul produit complémentaire, choisi par la boutique sur la fiche d'un article du panier. */
function Companion() {
  const { lines, first, add, t, money } = useStore();
  const x = lines.map((l) => (l.companion ? first(l.companion) : undefined)).find((c) => c && c.available > 0 && !lines.some((l) => l.productSlug === c.productSlug));
  return x ? (
    <div className="sf-companion">
      {x.image && <img src={x.image} alt="" loading="lazy" />}
      <span><small>{t("Va bien avec")}</small><b>{x.productName}</b><span className="sf-price">{money(x.price)}</span></span>
      <button type="button" className="sf-btn sm outline" onClick={() => add(x.sku)}>{t("Ajouter")}</button>
    </div>
  ) : null;
}

function CartEmpty() {
  const { base, t } = useStore();
  return (
    <div className="sf-empty sf-glass" style={{ marginTop: 24 }}>
      <Icon name="cart" size={28} />
      <strong>{t("Votre panier est vide.")}</strong>
      <Link href={`${base}/shop`} className="sf-btn primary">{t("Voir la boutique")}</Link>
    </div>
  );
}

/** Page panier. */
export function CartView() {
  const { base, lines, t, cur } = useStore(), { deal } = useDeal(lines, null);
  return (
    <div className="sf-page">
      <div className="sf-wrap">
        <h1 className="sf-h sf-ct">{t("Panier")}</h1>
        {!lines.length ? <CartEmpty /> : (
          <div className="sf-checkout">
            <section className="sf-panel sf-glass" aria-label={t("Articles")}><CartLines /><GiftRow sku={deal?.gift} /><Companion /></section>
            <aside className="sf-panel sf-glass" aria-label={t("Récapitulatif")}>
              <h2>{t("Récapitulatif")}</h2>
              <div className="sf-sum">
                <span>{t("Sous-total")}</span><span className="sf-price">{inCur(localTotal({ lines, shipping: 0 }, cur), cur)}</span>
                {deal && !deal.gift && <DealRow name={deal.promo.name} amount={deal.amount} />}
                <span className="sf-muted">{t("Livraison")}</span><span className="sf-muted">{t("Calculée à l'étape suivante")}</span>
                {deal && !deal.gift && <><span className="total">{t("Total des articles")}</span><span className="total sf-price">{inCur(localTotal({ lines, shipping: 0, discount: deal.amount }, cur), cur)}</span></>}
              </div>
              <PromoField lines={lines} shipping={null} />
              <Link href={`${base}/commande`} className="sf-btn primary block">{t("Passer la commande")} <Icon name="arrowRight" size={16} /></Link>
              <p className="sf-muted" style={{ fontSize: 13 }}>{t("Pas de compte à créer. Vous payez à la livraison.")}</p>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}

/** Panneau du panier (Tabula), ouvert à chaque ajout. Fermé quand on change de page. */
export function CartDrawer() {
  const { base, lines, count, open, setOpen, t, money, cur } = useStore(), { deal } = useDeal(lines, null);
  const ref = useRef<HTMLDialogElement>(null), path = usePathname();
  useEffect(() => { if (open) ref.current?.showModal(); else ref.current?.close(); }, [open]);
  useEffect(() => { setOpen(false); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps -- seulement au changement de page
  return (
    <dialog ref={ref} className="sf-cartpane" aria-label={t("Votre panier")} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div>
        <header><strong>{t("Votre panier")}{count > 0 && ` (${count})`}</strong><button type="button" className="sf-iconbtn" aria-label={t("Fermer le panier")} onClick={() => setOpen(false)}><Icon name="x" size={20} /></button></header>
        <div className="lines">{open && (lines.length ? <><CartLines /><GiftRow sku={deal?.gift} /><Companion /></> : <CartEmpty />)}</div>
        {lines.length > 0 && (
          <footer>
            <p><span>{t("Sous-total")}</span><strong className="sf-price">{inCur(localTotal({ lines, shipping: 0 }, cur), cur)}</strong></p>
            {deal && !deal.gift && <p className="sf-deal"><span>{t("Remise")} <small>{deal.promo.name}</small></span><strong className="sf-price">−&nbsp;{money(deal.amount)}</strong></p>}
            <small className="sf-muted">{t("Livraison calculée à l'étape suivante.")}</small>
            <Link href={`${base}/commande`} className="sf-btn primary block">{t("Commander")}</Link>
            <Link href={`${base}/panier`} className="sf-btn outline block">{t("Voir le panier")}</Link>
          </footer>
        )}
      </div>
    </dialog>
  );
}
