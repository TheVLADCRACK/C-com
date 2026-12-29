"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/icons";
import { needsPromo, pickPopup, type Popup } from "@/lib/popup";
import { bestPromo, concerns, countdown, currentPromo, type Promo, promoLabel, promoState } from "@/lib/promo";
import type { Product } from "@/lib/types";
import { checkPromo } from "@/server/actions/shop";
import { type CatalogItem, useStore } from "./cart";
import { SubscribeForm } from "./subscribe-form";

/** Heure courante, rafraîchie chaque seconde après le premier affichage (qui reprend l'heure du serveur). */
function useNow(at: number) {
  const [now, setNow] = useState(at);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  return now;
}

/** Temps restant jusqu'à la vraie fin d'une promotion : jamais un compteur qui repart à zéro. */
export function Countdown({ endsAt, at }: { endsAt: string; at: number }) {
  const { t } = useStore(), left = Date.parse(endsAt) - useNow(at);
  if (left <= 0) return <p className="sf-timer" role="status">{t("Promotion terminée")}</p>;
  return <div className="sf-timer" role="timer" aria-label={t("Temps restant")}>{countdown(left).map(([label, n]) => <span key={label}><b>{String(n).padStart(2, "0")}</b><small>{t(label)}</small></span>)}</div>;
}

export function PromoCode({ code }: { code: string }) {
  const { t } = useStore(), [done, setDone] = useState(false);
  return <button type="button" className="sf-code" aria-label={t("Copier le code {0}", code)} onClick={() => navigator.clipboard?.writeText(code).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); }, () => {})}><b>{code}</b><span role="status">{done ? t("Copié") : t("Copier")}</span></button>;
}

const title = (p: Promo) => p.title || p.name;
/** Bandeau de la promotion en cours, et fenêtre du moment : une seule par visite, jamais pendant un achat. */
export function PromoLayer({ promos, popups, at }: { promos: Promo[]; popups: Popup[]; at: number }) {
  const { base, storeSlug, t, money } = useStore(), path = usePathname();
  const bar = currentPromo(promos.filter((p) => p.banner), at);
  const [pop, setPop] = useState<{ popup: Popup; promo?: Promo } | null>(null);
  useEffect(() => {
    if (!popups.length || window.parent !== window) return;
    const visit = `fenetre:${storeSlug}`, seen = (id: string) => { try { return !!sessionStorage.getItem(visit) || Date.now() - Number(localStorage.getItem(`${visit}:${id}`) ?? 0) < 7 * 86_400_000; } catch { return true; } };
    const local = path.replace(new RegExp(`^${base}(?=/|$)`), "") || "/", pick = () => pickPopup(popups, promos, local, Date.now(), seen);
    const next = pick();
    if (!next) return;
    const timer = setTimeout(() => {
      const now = pick();
      if (!now || document.querySelector("dialog[open]")) return;
      try { sessionStorage.setItem(visit, "1"); localStorage.setItem(`${visit}:${now.popup.id}`, String(Date.now())); } catch { return; }
      setPop(now);
    }, next.popup.delay * 1000);
    return () => clearTimeout(timer);
  }, [popups, promos, path, base, storeSlug]);
  return <>
    {bar && <div className="sf-promobar"><p><strong>{title(bar)}</strong> <span>{bar.message || promoLabel(bar, t, money)}</span></p>{bar.code && <PromoCode code={bar.code} />}{bar.endsAt && <Countdown endsAt={bar.endsAt} at={at} />}</div>}
    {pop && <PopupDialog key={pop.popup.id} {...pop} at={at} onClose={() => setPop(null)} />}
  </>;
}

/** Fenêtre, selon son modèle. */
export function PopupDialog({ popup: p, promo, at, onClose }: { popup: Popup; promo?: Promo; at: number; onClose: () => void }) {
  const { base, t, money } = useStore(), ref = useRef<HTMLDialogElement>(null), [given, setGiven] = useState("");
  useEffect(() => { ref.current?.showModal(); }, []);
  const close = () => ref.current?.close();
  const href = needsPromo(p.kind) && promo?.category ? `/shop?categorie=${promo.category}` : p.href;
  return (
    <dialog ref={ref} className="sf-pop" data-kind={p.kind} aria-labelledby="sf-pop-t" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      {p.image && <img src={p.image} alt="" />}
      <div>
        <button type="button" className="sf-iconbtn" aria-label={t("Fermer")} onClick={close}><Icon name="x" size={20} /></button>
        {promo && needsPromo(p.kind) && <strong className="big">{promoLabel(promo, t, money)}</strong>}
        <h2 id="sf-pop-t" className="sf-h">{p.title}</h2>
        {p.message && <p>{p.message}</p>}
        {p.kind === "code" && promo?.code && <PromoCode code={promo.code} />}
        {p.kind === "rebours" && promo?.endsAt && <Countdown endsAt={promo.endsAt} at={at} />}
        {p.kind === "contact" && (given ? <><p role="status">{t("Merci ! Voici votre code, à saisir au moment de commander.")}</p><PromoCode code={given} /></> : <SubscribeForm id="sf-pop-in" popup={p} button={p.button || t("Je m'inscris")} buttonClass="sf-btn primary block" inputClass="sf-input" onDone={setGiven} />)}
        {p.kind !== "contact" && p.button && (href.startsWith("/") ? <Link href={`${base}${href}`} className="sf-btn primary block" onClick={close}>{p.button}</Link> : <a href={href} className="sf-btn primary block" target="_blank" rel="noopener noreferrer">{p.button}</a>)}
      </div>
    </dialog>
  );
}

/** Remise du panier : promotion automatique ou code saisi, la plus avantageuse des deux. `lines` : articles, cadeau compris. */
export function useDeal(lines: (CatalogItem & { qty: number })[], shipping: number | null) {
  const { promos, typed, find } = useStore();
  const gift = (sku: string) => { const x = find(sku); return x && { ...x, qty: 1 }; };
  const own = typed ? bestPromo([typed], lines, shipping, Date.now(), gift) : null;
  const typedOk = !!typed && promoState(typed, Date.now()) === "live" && (!!own || (typed.kind === "shipping" && shipping === null));
  return { deal: bestPromo([...(typedOk ? [typed] : []), ...promos.filter((p) => !p.code)], lines, shipping, Date.now(), gift), code: typedOk ? typed.code! : "", typedOk };
}

/** Lien « J'ai un code promo », qui ouvre la saisie. Ce n'est pas un formulaire : il vit dans celui de la commande. */
export function PromoField({ lines, shipping, onChange }: { lines: (CatalogItem & { qty: number })[]; shipping: number | null; onChange?: () => void }) {
  const { storeSlug, typed, setTyped, hasCode, t, money } = useStore(), { deal, typedOk } = useDeal(lines, shipping);
  const [open, setOpen] = useState(false), [text, setText] = useState(""), [err, setErr] = useState(""), [busy, start] = useTransition();
  const apply = () => start(async () => {
    const r = await checkPromo(storeSlug, text).catch(() => ({ ok: false as const, error: t("Connexion interrompue. Réessayez.") }));
    if (!r.ok) return setErr(r.error);
    setErr(""); setText(""); setTyped(r.promo); onChange?.();
  });
  if (typed) return (
    <div className="sf-promofield">
      <p><Icon name="tag" size={15} /> {t("Code")} <b>{typed.code}</b> <button type="button" onClick={() => { setTyped(null); onChange?.(); }}>{t("Retirer")}</button></p>
      {!typedOk ? <small className="sf-error" role="status">{typed.minSubtotal ? t("Valable à partir de {0} d'articles concernés.", money(typed.minSubtotal)) : t("Ce code ne s'applique pas à ces articles.")}</small>
        : deal && deal.promo.id !== typed.id && <small className="sf-muted">{t("La promotion « {0} » vous fait économiser plus : elle est appliquée à la place.", deal.promo.name)}</small>}
    </div>
  );
  if (!hasCode) return null;
  if (!open) return <div className="sf-promofield"><p><Icon name="tag" size={15} /> <button type="button" aria-expanded={false} onClick={() => setOpen(true)}>{t("J'ai un code promo")}</button></p></div>;
  return (
    <div className="sf-promofield">
      <label className="sf-field"><span>{t("Code promo")}</span>
        <span className="row"><input className="sf-input" autoFocus value={text} maxLength={30} autoCapitalize="characters" autoComplete="off" aria-invalid={!!err} onChange={(e) => { setText(e.target.value.toUpperCase()); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (text.trim()) apply(); } }} />
          <button type="button" className="sf-btn outline" disabled={busy || !text.trim()} onClick={apply}>{busy ? "…" : t("Appliquer")}</button></span>
      </label>
      {err && <small className="sf-error" role="alert">{err}</small>}
    </div>
  );
}

/** Ligne « Remise » d'un récapitulatif. */
export function DealRow({ name, amount }: { name: string; amount: number }) {
  const { t, money } = useStore();
  return <><span className="sf-deal">{t("Remise")} <small>{name}</small></span><span className="sf-price sf-deal">−&nbsp;{money(amount)}</span></>;
}
/** Article offert, affiché sous les articles du panier. */
export function GiftRow({ sku }: { sku?: string }) {
  const { t, find } = useStore(), g = sku ? find(sku) : undefined;
  return g ? <p className="sf-gift"><Icon name="gift" size={16} /> <span>{t("Offert : {0}", g.productName)}</span></p> : null;
}

/** Offres en cours qui concernent un produit, sur sa fiche. */
export function Offers({ p, onQty }: { p: Product; onQty?: (sku: string, qty: number) => void }) {
  const { promos, find, first, addAll, t, money, base } = useStore();
  const line = { category: p.categoryPath, productSlug: p.slug }, v = p.variants.find((x) => x.available > 0) ?? p.variants[0]!;
  const live = promos.filter((x) => !x.code && promoState(x, Date.now()) === "live" && ["pack", "lot", "tiers", "bogo", "gift"].includes(x.kind) && concerns(x, line));
  if (!live.length) return null;
  return (
    <div className="sf-offers">
      {live.map((x) => {
        const head = <p><Icon name={x.kind === "gift" ? "gift" : "tag"} size={16} /> <strong>{promoLabel(x, t, money)}</strong>{x.message && <span>{x.message}</span>}</p>;
        if (x.kind === "tiers") return <div key={x.id}>{head}<div className="tiers">{[...(x.config.tiers ?? [])].sort((a, b) => a.qty - b.qty).map((r) => (
          <button key={r.qty} type="button" disabled={v.available < r.qty} onClick={() => onQty?.(v.sku, r.qty)}><b>{t("{0} pièces", r.qty)}</b><span>−{r.percent}&nbsp;%</span><small>{t("{0} l'unité", money(Math.round(v.price * (1 - r.percent / 100))))}</small></button>
        ))}</div></div>;
        if (x.kind === "pack") {
          const items = (x.config.items ?? []).map((i) => ({ ...i, item: (i.slug === p.slug ? find(v.sku) : undefined) ?? first(i.slug) })), ready = items.every((i) => i.item && i.item.available >= i.qty);
          const off = items.reduce((n, i) => n + (i.item?.price ?? 0) * i.qty, 0) - x.value;
          return <div key={x.id}>{head}
            <ul>{items.map((i) => i.item && <li key={i.slug}>{i.item.image && <img src={i.item.image} alt="" width={40} height={40} loading="lazy" />}<Link href={`${base}/produits/${i.slug}`}>{i.item.productName}{i.qty > 1 && ` × ${i.qty}`}</Link></li>)}</ul>
            {ready && off > 0 && <button type="button" className="sf-btn outline block" onClick={() => addAll(items.map((i) => ({ sku: i.item!.sku, qty: i.qty })))}>{t("Ajouter le pack")} · {t("vous économisez {0}", money(off))}</button>}
          </div>;
        }
        const gift = x.kind === "gift" ? find(x.config.gift ?? "") : undefined;
        if (x.kind === "gift" && !gift?.available) return null;
        return <div key={x.id}>{head}{gift && <small>{t("Offert : {0}", gift.productName)}</small>}</div>;
      })}
    </div>
  );
}
