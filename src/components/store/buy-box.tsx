"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/icons";
import { lineIn, mobileOf } from "@/lib/countries";
import { MAX_QTY } from "@/lib/promo";
import { waLink } from "@/lib/wa";
import { alertStock } from "@/server/actions/shop";
import type { Product } from "@/lib/types";
import { useStore } from "./cart";
import { Offers } from "./promo";
import { track } from "./tracking";

export function Gallery({ images }: { images: Product["images"] }) {
  const { t } = useStore(), [i, setI] = useState(0);
  const cur = images[i];
  const go = (d: number) => setI((k) => (k + d + images.length) % images.length);
  return (
    <div className="sf-gallery">
      <div className="main sf-glass" style={{ position: "relative" }}>
        {cur && <img src={cur.src} srcSet={cur.srcSet} sizes="(max-width: 960px) 92vw, 640px" alt={cur.alt} width={cur.width} height={cur.height} fetchPriority={i === 0 ? "high" : "auto"} />}
        {images.length > 1 && (
          <div className="sf-arrows" style={{ position: "absolute", right: 14, bottom: 14 }}>
            <button onClick={() => go(-1)} aria-label={t("Photo précédente")}><Icon name="arrowLeft" size={16} /></button>
            <button onClick={() => go(1)} aria-label={t("Photo suivante")}><Icon name="arrowRight" size={16} /></button>
          </div>
        )}
      </div>
      {images.length > 1 && (
        <div className="thumbs" role="group" aria-label={t("Photos du produit")}>
          {images.map((im, k) => (
            <button key={k} aria-current={k === i} aria-label={t("Photo {0} sur {1}", k + 1, images.length)} onClick={() => setI(k)}><img src={im.src} alt="" loading="lazy" /></button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Bloc d'achat : prix, version, quantité, boutons, délai par ville, et barre fixe sur mobile quand les boutons sortent de l'écran. */
/** Boutons affichés selon le modèle de page produit ; `shipNote` vient des villes desservies (frais et délais réels). */
export function BuyBox({ p, cart = true, direct = true, whatsapp = "", shipNote }: { p: Product; cart?: boolean; direct?: boolean; /** Numéro de la boutique : bouton « Commander sur WhatsApp ». */ whatsapp?: string; shipNote: string }) {
  const { base, add, t, money, cur } = useStore();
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
  const buyNow = () => router.push(`${base}/commande?article=${encodeURIComponent(sku)}&qte=${qty}`);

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
        {cart && <button className="sf-btn gold lg block" disabled={out} onClick={addIt}><Icon name="cart" size={18} /> {t("Ajouter au panier")}</button>}
        {direct && <button className="sf-btn primary lg block" disabled={out} onClick={buyNow}>{t("Acheter maintenant")} <Icon name="arrowRight" size={16} /></button>}
        {whatsapp && !out && <a className="sf-btn outline lg block" target="_blank" rel="noopener noreferrer" onClick={() => track("Contact")} href={waLink(whatsapp, t("Bonjour, je souhaite commander : {0} × {1} ({2}).", `${p.name}${p.variants.length > 1 ? ` (${v.title})` : ""}`, qty, lineIn(v.price, qty, cur)))}><Icon name="message" size={18} /> {t("Commander sur WhatsApp")}</a>}
        {shipNote && <p className="sf-ship">{shipNote}</p>}
      </div>
      <div className="sf-sticky" hidden={!stuck || out}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
          <div className="sf-price" style={{ fontWeight: 700 }}>{money(v.price)}</div>
        </div>
        {direct ? <button className="sf-btn gold" onClick={buyNow}>{t("Acheter maintenant")}</button> : <button className="sf-btn gold" onClick={addIt}>{t("Ajouter au panier")}</button>}
      </div>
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
