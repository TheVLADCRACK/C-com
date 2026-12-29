"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/ui/icons";
import { xaf } from "@/lib/format";
import { useStore } from "./cart";
import { DealRow, PromoField, useDeal } from "./promo";

function CartLines() {
  const { base, lines, set } = useStore();
  return lines.map((l) => (
    <div className="sf-line" key={l.sku}>
      {l.image ? <img src={l.image} alt="" /> : <span />}
      <div>
        <Link href={`${base}/produits/${l.productSlug}`} style={{ fontWeight: 600 }}>{l.productName}</Link>
        <div className="sf-muted" style={{ fontSize: 13 }}>{l.variantTitle} · {xaf(l.price)}</div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 8 }}>
          <div className="sf-qty" role="group" aria-label={`Quantité de ${l.productName}`}>
            <button onClick={() => set(l.sku, l.qty - 1)} aria-label="Diminuer">−</button>
            <span>{l.qty}</span>
            <button onClick={() => set(l.sku, l.qty + 1)} aria-label="Augmenter" disabled={l.qty >= Math.min(l.available, 5)}>+</button>
          </div>
          <button className="sf-btn sm outline" onClick={() => set(l.sku, 0)}>Retirer</button>
        </div>
      </div>
      <strong className="sf-price">{xaf(l.price * l.qty)}</strong>
    </div>
  ));
}

function CartEmpty() {
  const { base } = useStore();
  return (
    <div className="sf-empty sf-glass" style={{ marginTop: 24 }}>
      <Icon name="cart" size={28} />
      <strong>Votre panier est vide.</strong>
      <Link href={`${base}/shop`} className="sf-btn primary">Voir la boutique</Link>
    </div>
  );
}

/** Page panier. */
export function CartView() {
  const { base, lines, subtotal } = useStore(), { deal } = useDeal(lines, null);
  return (
    <div className="sf-page">
      <div className="sf-wrap">
        <h1 className="sf-h sf-ct">Panier</h1>
        {!lines.length ? <CartEmpty /> : (
          <div className="sf-checkout">
            <section className="sf-panel sf-glass" aria-label="Articles"><CartLines /></section>
            <aside className="sf-panel sf-glass" aria-label="Récapitulatif">
              <h2>Récapitulatif</h2>
              <div className="sf-sum">
                <span>Sous-total</span><span className="sf-price">{xaf(subtotal)}</span>
                {deal && <DealRow name={deal.promo.name} amount={deal.amount} />}
                <span className="sf-muted">Livraison</span><span className="sf-muted">Calculée à l'étape suivante</span>
                {deal && <><span className="total">Total des articles</span><span className="total sf-price">{xaf(subtotal - deal.amount)}</span></>}
              </div>
              <PromoField lines={lines} shipping={null} />
              <Link href={`${base}/commande`} className="sf-btn primary block">Passer la commande <Icon name="arrowRight" size={16} /></Link>
              <p className="sf-muted" style={{ fontSize: 13 }}>Pas de compte à créer. Vous payez à la livraison.</p>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}

/** Panneau du panier (Tabula), ouvert à chaque ajout. Fermé quand on change de page. */
export function CartDrawer() {
  const { base, lines, count, subtotal, open, setOpen } = useStore(), { deal } = useDeal(lines, null);
  const ref = useRef<HTMLDialogElement>(null), path = usePathname();
  useEffect(() => { if (open) ref.current?.showModal(); else ref.current?.close(); }, [open]);
  useEffect(() => { setOpen(false); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps -- seulement au changement de page
  return (
    <dialog ref={ref} className="sf-cartpane" aria-label="Votre panier" onClose={() => setOpen(false)} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div>
        <header><strong>Votre panier{count > 0 && ` (${count})`}</strong><button type="button" className="sf-iconbtn" aria-label="Fermer le panier" onClick={() => setOpen(false)}><Icon name="x" size={20} /></button></header>
        <div className="lines">{open && (lines.length ? <CartLines /> : <CartEmpty />)}</div>
        {lines.length > 0 && (
          <footer>
            <p><span>Sous-total</span><strong className="sf-price">{xaf(subtotal)}</strong></p>
            {deal && <p className="sf-deal"><span>Remise <small>{deal.promo.name}</small></span><strong className="sf-price">−&nbsp;{xaf(deal.amount)}</strong></p>}
            <small className="sf-muted">Livraison calculée à l'étape suivante.</small>
            <Link href={`${base}/commande`} className="sf-btn primary block">Commander</Link>
            <Link href={`${base}/panier`} className="sf-btn outline block">Voir le panier</Link>
          </footer>
        )}
      </div>
    </dialog>
  );
}
