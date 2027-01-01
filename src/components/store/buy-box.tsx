"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/icons";
import { mobileOf } from "@/lib/countries";
import { QUICK_CHECKOUT } from "@/lib/checkout";
import { MAX_QTY } from "@/lib/promo";
import { alertStock } from "@/server/actions/shop";
import type { City, Product } from "@/lib/types";
import { useStore } from "./cart";
import { CheckoutForm } from "./checkout-form";
import { Offers } from "./promo";
import { track } from "./tracking";

export function Gallery({ images }: { images: Product["images"] }) {
  const { t } = useStore(), [i, setI] = useState(0);
  const rail = useRef<HTMLDivElement>(null), thumbs = useRef<HTMLDivElement>(null);
  // La position de défilement fait foi : doigt, flèches et miniatures passent tous par elle.
  const show = (k: number) => { const el = rail.current; el?.scrollTo({ left: k * el.clientWidth }); };
  const go = (d: number) => show((i + d + images.length) % images.length);
  useEffect(() => {
    const el = thumbs.current, b = el?.children[i] as HTMLElement | undefined;
    if (el && b) el.scrollTo({ left: b.offsetLeft - (el.firstElementChild as HTMLElement).offsetLeft - (el.clientWidth - b.offsetWidth) / 2 });
  }, [i]);
  return (
    <div className="sf-gallery">
      <div className="main sf-glass" style={{ position: "relative" }}>
        <div className="track" ref={rail} onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {images.map((im, k) => (
            <img key={k} src={im.src} srcSet={im.srcSet} sizes="(max-width: 960px) 92vw, 640px" alt={im.alt} width={im.width} height={im.height} loading={k ? "lazy" : "eager"} fetchPriority={k ? "auto" : "high"} draggable={false} />
          ))}
        </div>
        {images.length > 1 && (
          <div className="sf-arrows" style={{ position: "absolute", right: 14, bottom: 14 }}>
            <button onClick={() => go(-1)} aria-label={t("Photo précédente")}><Icon name="arrowLeft" size={16} /></button>
            <button onClick={() => go(1)} aria-label={t("Photo suivante")}><Icon name="arrowRight" size={16} /></button>
          </div>
        )}
      </div>
      {images.length > 1 && (
        <div className="thumbs" ref={thumbs} role="group" aria-label={t("Photos du produit")}>
          {images.map((im, k) => (
            <button key={k} aria-current={k === i} aria-label={t("Photo {0} sur {1}", k + 1, images.length)} onClick={() => show(k)}><img src={im.src} alt="" loading="lazy" /></button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Bloc d'achat : prix, version, quantité, boutons réglés par la boutique, et barre fixe sur mobile quand les boutons sortent de l'écran. `shipNote` vient des villes desservies (frais et délais réels). */
export function BuyBox({ p, cities, shipNote }: { p: Product; cities: City[]; shipNote: string }) {
  const { base, storeSlug, add, t, money, buy: { cart, direct, quick, whatsapp } } = useStore();
  const router = useRouter();
  const [sku, setSku] = useState((p.variants.find((v) => v.available > 0) ?? p.variants[0]!).sku);
  const [qty, setQty] = useState(1);
  const [stuck, setStuck] = useState(false);
  const ctas = useRef<HTMLDivElement>(null);
  const v = p.variants.find((x) => x.sku === sku)!;
  const max = Math.min(v.available, MAX_QTY);
  const out = v.available <= 0;
  const save = v.compareAt && v.compareAt > v.price ? v.compareAt - v.price : 0;

  useEffect(() => { track("ViewContent", { id: p.variants[0]!.sku, name: p.name, value: p.variants[0]!.price }); }, [p]);
  useEffect(() => {
    const el = ctas.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setStuck(!e!.isIntersecting && e!.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const addIt = () => { add(sku, qty); track("AddToCart", { id: sku, name: p.name, value: v.price * qty }); };
  // Achat direct : le formulaire de commande avec ce seul article, sans passer par le panier.
  // Commande rapide ou WhatsApp : formulaire court par-dessus la fiche, sans la quitter.
  const [ask, setAsk] = useState<"order" | "whatsapp" | null>(null);
  const buyNow = () => (quick ? setAsk("order") : router.push(`${base}/commande?article=${encodeURIComponent(sku)}&qte=${qty}`));
  const buyLabel = t(quick ? "Commander" : "Acheter maintenant"), askWa = () => { track("Contact"); setAsk("whatsapp"); };

  return (
    <>
      <div className="sf-pricebox">
        {save > 0 && <span className="was">{money(v.compareAt!)}</span>}
        <span className="now">{money(v.price)}{save > 0 && <span className="sf-save">{t("Économisez {0}", money(save))}</span>}</span>
        <span className="sf-muted" style={{ fontSize: 13 }}>{t("Payez à la livraison, après avoir vu votre colis.")}</span>
      </div>
      {p.variants.length > 1 && (
        <div>
          <div className="sf-optlabel">{t("Version")} : <span className="sf-muted" style={{ fontWeight: 500 }}>{v.title}</span></div>
          <div className="sf-variants" role="group" aria-label={t("Version")}>
            {p.variants.map((x) => (
              <button key={x.sku} aria-pressed={x.sku === sku} data-out={x.available <= 0 || undefined} onClick={() => { setSku(x.sku); setQty(1); }}>{x.title}</button>
            ))}
          </div>
        </div>
      )}
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <div className="sf-qty" role="group" aria-label={t("Quantité")}>
          <button onClick={() => setQty(Math.max(1, qty - 1))} aria-label={t("Diminuer")} disabled={qty <= 1}>−</button>
          <span aria-live="polite">{qty}</span>
          <button onClick={() => setQty(Math.min(max, qty + 1))} aria-label={t("Augmenter")} disabled={qty >= max}>+</button>
        </div>
        <span style={{ fontSize: 14, fontWeight: 600, color: out ? "var(--badge)" : "var(--ok)" }}>
          {out ? t("Épuisé pour le moment") : v.available <= 5 ? t("Plus que {0} en stock", v.available) : t("En stock, prêt à partir")}
        </span>
      </div>
      <Offers p={p} onQty={(s, n) => { setSku(s); setQty(Math.min(n, MAX_QTY)); }} />
      {out && <StockAlert key={sku} sku={sku} />}
      <div className="sf-ctas" ref={ctas}>
        {direct && <button className="sf-btn primary lg block" disabled={out} onClick={buyNow}>{buyLabel} <Icon name="arrowRight" size={16} /></button>}
        {cart && <button className={`sf-btn ${direct ? "outline" : "gold"} lg block`} disabled={out} onClick={addIt}><Icon name="cart" size={18} /> {t("Ajouter au panier")}</button>}
        {whatsapp && !out && <button className="sf-btn outline lg block" onClick={askWa}><Icon name="whatsapp" size={18} /> {t("Commander sur WhatsApp")}</button>}
        {shipNote && <p className="sf-ship">{shipNote}</p>}
      </div>
      <div className="sf-sticky" hidden={!stuck || out}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
          <div className="sf-price" style={{ fontWeight: 700 }}>{money(v.price)}</div>
        </div>
        {direct ? <button className="sf-btn gold" onClick={buyNow}>{buyLabel}</button> : cart ? <button className="sf-btn gold" onClick={addIt}>{t("Ajouter au panier")}</button> : <button className="sf-btn gold" onClick={askWa}>{t("Commander")}</button>}
      </div>
      {ask && (
        <dialog ref={(d) => { if (d && !d.open) d.showModal(); }} className="sf-pop sf-quick" aria-label={t("Votre commande")} onClose={() => setAsk(null)}>
          <div>
            <button type="button" className="sf-iconbtn" aria-label={t("Fermer")} onClick={() => setAsk(null)}><Icon name="x" size={20} /></button>
            <h2 className="sf-h">{t("Votre commande")}</h2>
            <CheckoutForm cities={cities} storeSlug={storeSlug} countries={[]} form={QUICK_CHECKOUT} direct={{ sku, qty }} quick={ask} />
          </div>
        </dialog>
      )}
    </>
  );
}

/** Article épuisé : le client laisse son WhatsApp, l'équipe est prévenue dès qu'il revient. */
function StockAlert({ sku }: { sku: string }) {
  const { storeSlug, t, country } = useStore(), [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null), [busy, start] = useTransition();
  if (msg?.ok) return <p className="sf-alert" role="status"><Icon name="check" size={16} /> {msg.text}</p>;
  return (
    <form className="sf-alert" noValidate onSubmit={(e) => {
      e.preventDefault();
      const phone = String(new FormData(e.currentTarget).get("phone") ?? "");
      if (!mobileOf(phone, country)) return setMsg({ ok: false, text: t("Numéro WhatsApp invalide.") });
      start(async () => {
        const r = await alertStock(storeSlug, sku, phone).catch(() => ({ ok: false as const, error: t("Connexion interrompue. Réessayez.") }));
        setMsg(r.ok ? { ok: true, text: t("C'est noté : nous vous écrivons dès son retour.") } : { ok: false, text: r.error });
      });
    }}>
      <label className="sf-field"><span>{t("Me prévenir de son retour")}</span>
        <span className="row"><input name="phone" className="sf-input" inputMode="tel" autoComplete="tel" placeholder={t("Votre numéro WhatsApp")} maxLength={30} aria-invalid={!!msg} /><button className="sf-btn primary" disabled={busy}>{busy ? "…" : t("Me prévenir")}</button></span>
      </label>
      {msg && <small className="sf-error" role="alert">{msg.text}</small>}
    </form>
  );
}
