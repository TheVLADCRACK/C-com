"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/icons";
import { nf, xaf } from "@/lib/format";
import { bestPromo, countdown, currentPromo, type Promo, promoAmount, promoLabel, type PromoLine, promoState } from "@/lib/promo";
import { checkPromo } from "@/server/actions/shop";
import { useStore } from "./cart";

/** Heure courante, rafraîchie chaque seconde après le premier affichage (qui reprend l'heure du serveur). */
function useNow(at: number) {
  const [now, setNow] = useState(at);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  return now;
}

/** Temps restant jusqu'à la vraie fin d'une promotion : jamais un compteur qui repart à zéro. */
export function Countdown({ endsAt, at }: { endsAt: string; at: number }) {
  const left = Date.parse(endsAt) - useNow(at);
  if (left <= 0) return <p className="sf-timer" role="status">Promotion terminée</p>;
  return <div className="sf-timer" role="timer" aria-label="Temps restant">{countdown(left).map(([label, n]) => <span key={label}><b>{String(n).padStart(2, "0")}</b><small>{label}</small></span>)}</div>;
}

export function PromoCode({ code }: { code: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="sf-code" aria-label={`Copier le code ${code}`} onClick={() => navigator.clipboard?.writeText(code).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); }, () => {})}><b>{code}</b><span role="status">{done ? "Copié" : "Copier"}</span></button>;
}

const title = (p: Promo) => p.title || p.name;
/** Bandeau et fenêtre d'annonce des promotions en cours, sur toutes les pages. */
export function PromoLayer({ promos, at }: { promos: Promo[]; at: number }) {
  const { base } = useStore(), path = usePathname(), ref = useRef<HTMLDialogElement>(null);
  const bar = currentPromo(promos.filter((p) => p.banner), at), pop = currentPromo(promos.filter((p) => p.popup), at);
  const quiet = /\/(commande|panier|suivi-commande)(\/|$)/.test(path); // jamais pendant un achat
  useEffect(() => {
    if (!pop || quiet || window.parent !== window) return;
    const key = `promo-vue:${pop.id}`;
    const seen = () => { try { return !!localStorage.getItem(key); } catch { return true; } };
    if (seen()) return;
    const t = setTimeout(() => {
      if (document.querySelector("dialog[open]") || promoState(pop, Date.now()) !== "live") return;
      ref.current?.showModal();
      try { localStorage.setItem(key, "1"); } catch { /* stockage indisponible : la fenêtre pourra revenir */ }
    }, 6000);
    return () => clearTimeout(t);
  }, [pop, quiet, path]);
  const close = () => ref.current?.close();
  return <>
    {bar && <div className="sf-promobar"><p><strong>{title(bar)}</strong> <span>{bar.message || promoLabel(bar)}</span></p>{bar.code && <PromoCode code={bar.code} />}{bar.endsAt && <Countdown endsAt={bar.endsAt} at={at} />}</div>}
    {pop && <dialog ref={ref} className="sf-pop" aria-labelledby="sf-pop-t" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div>
        <button type="button" className="sf-iconbtn" aria-label="Fermer" onClick={close}><Icon name="x" size={20} /></button>
        <strong className="big">{promoLabel(pop)}</strong>
        <h2 id="sf-pop-t" className="sf-h">{title(pop)}</h2>
        {pop.message && <p>{pop.message}</p>}
        {pop.code && <PromoCode code={pop.code} />}
        {pop.endsAt && <Countdown endsAt={pop.endsAt} at={at} />}
        <Link href={`${base}/shop${pop.category ? `?categorie=${pop.category}` : ""}`} className="sf-btn primary block" onClick={close}>Voir les produits</Link>
      </div>
    </dialog>}
  </>;
}

/** Remise du panier : promotion automatique ou code saisi, la plus avantageuse des deux. */
export function useDeal(lines: PromoLine[], shipping: number | null) {
  const { promos, typed } = useStore();
  const typedOk = !!typed && promoState(typed, Date.now()) === "live" && (promoAmount(typed, lines, shipping) > 0 || (typed.kind === "shipping" && shipping === null));
  return { deal: bestPromo([...(typedOk ? [typed] : []), ...promos.filter((p) => !p.code)], lines, shipping, Date.now()), code: typedOk ? typed.code! : "", typedOk };
}

/** Saisie d'un code promo. Ce n'est pas un formulaire : il vit dans celui de la commande. */
export function PromoField({ lines, shipping, onChange }: { lines: PromoLine[]; shipping: number | null; onChange?: () => void }) {
  const { storeSlug, typed, setTyped } = useStore(), { deal, typedOk } = useDeal(lines, shipping);
  const [text, setText] = useState(""), [err, setErr] = useState(""), [busy, start] = useTransition();
  const apply = () => start(async () => {
    const r = await checkPromo(storeSlug, text).catch(() => ({ ok: false as const, error: "Connexion interrompue. Réessayez." }));
    if (!r.ok) return setErr(r.error);
    setErr(""); setText(""); setTyped(r.promo); onChange?.();
  });
  if (typed) return (
    <div className="sf-promofield">
      <p><Icon name="tag" size={15} /> Code <b>{typed.code}</b> <button type="button" onClick={() => { setTyped(null); onChange?.(); }}>Retirer</button></p>
      {!typedOk ? <small className="sf-error" role="status">{typed.minSubtotal ? `Valable à partir de ${xaf(typed.minSubtotal)} d'articles concernés.` : "Ce code ne s'applique pas à ces articles."}</small>
        : deal && deal.promo.id !== typed.id && <small className="sf-muted">La promotion « {deal.promo.name} » vous fait économiser plus : elle est appliquée à la place.</small>}
    </div>
  );
  return (
    <div className="sf-promofield">
      <label className="sf-field"><span>Code promo</span>
        <span className="row"><input className="sf-input" value={text} maxLength={30} autoCapitalize="characters" autoComplete="off" aria-invalid={!!err} onChange={(e) => { setText(e.target.value.toUpperCase()); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (text.trim()) apply(); } }} />
          <button type="button" className="sf-btn outline" disabled={busy || !text.trim()} onClick={apply}>{busy ? "…" : "Appliquer"}</button></span>
      </label>
      {err && <small className="sf-error" role="alert">{err}</small>}
    </div>
  );
}

/** Ligne « Remise » d'un récapitulatif. */
export const DealRow = ({ name, amount }: { name: string; amount: number }) => <><span className="sf-deal">Remise <small>{name}</small></span><span className="sf-price sf-deal">−{`\u00a0${nf(amount)}`}&nbsp;FCFA</span></>;
