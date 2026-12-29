"use client";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { type Slip, slipPdf } from "@/lib/slip-pdf";
import { orderInvoice, orderPaymentStatus, retryPayment } from "@/server/actions/shop";
import type { T } from "@/lib/i18n";
import { useStore } from "./cart";
import { track } from "./tracking";

export const slipKey = (number: string) => `slip:${number}`;
export const waKey = (number: string) => `wa:${number}`;

/** Envoie la commande sur WhatsApp, avec ce que le client vient de saisir. S'ouvre une seule fois sans clic, quand il a commandé par WhatsApp. */
export function WhatsAppOrder({ number, fallback }: { number: string; fallback: string }) {
  const { t } = useStore(), [href, setHref] = useState("");
  useEffect(() => {
    try {
      const w = JSON.parse(sessionStorage.getItem(waKey(number)) ?? "null") as { open: boolean; href: string } | null;
      if (!w) return;
      setHref(w.href);
      if (!w.open) return;
      sessionStorage.setItem(waKey(number), JSON.stringify({ ...w, open: false }));
      window.location.assign(w.href);
    } catch { /* stockage indisponible : le lien simple reste */ }
  }, [number]);
  return <a className="sf-btn outline" href={href || fallback} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" size={16} /> {t(href ? "Envoyer ma commande sur WhatsApp" : "Écrire sur WhatsApp")}</a>;
}
type Stored = Slip & { online?: boolean };

function download(s: Slip, t: T, lang: string) {
  const name = `${t(s.invoice ? "Facture" : "Bordereau")}-${s.number}.pdf`.toLowerCase();
  const url = URL.createObjectURL(new Blob([slipPdf(s, t, lang === "en" ? "en-GB" : "fr-FR") as BlobPart], { type: "application/pdf" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Bordereau proposé au téléchargement (jamais automatique) ; Purchase envoyé une seule fois.
 * Paiement en ligne : attend la confirmation du serveur (statut relu chez le prestataire) avant de marquer « Payé ».
 */
export function SlipDownload({ storeSlug, number, token }: { storeSlug: string; number: string; token: string }) {
  const { t, lang, base } = useStore();
  const [slip, setSlip] = useState<Stored | null>(null);
  const [state, setState] = useState<"idle" | "waiting" | "failed" | "timeout">("idle");

  const [paid, setPaid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const retry = async () => {
    setBusy(true);
    const r = await retryPayment(storeSlug, number, token).catch(() => ({ error: t("Connexion interrompue. Réessayez.") }) as Awaited<ReturnType<typeof retryPayment>>);
    if (r.url) return window.location.assign(r.url);
    if (r.paid) return window.location.reload();
    setBusy(false);
    setNote(r.error ?? "");
  };

  const finish = (s: Stored) => {
    try {
      sessionStorage.setItem(slipKey(number), JSON.stringify(s));
      if (sessionStorage.getItem(`${slipKey(number)}:done`)) return;
      sessionStorage.setItem(`${slipKey(number)}:done`, "1");
    } catch { return; }
    track("Purchase", { orderNumber: s.number, value: s.total, items: s.lines.map((l) => ({ id: l.name, name: l.name, value: l.unitPrice, quantity: l.quantity })) });
  };

  useEffect(() => {
    let s: Stored | null = null;
    try { s = JSON.parse(sessionStorage.getItem(slipKey(number)) ?? "null") as Stored | null; } catch { /* stockage indisponible */ }
    if (s?.number !== number) s = null;
    setSlip(s);
    if (s && (!s.online || s.paid)) { setPaid(!!s.paid); return finish(s); }
    if (!token) return;
    // Mobile Money ou carte : vérification toutes les 4 s pendant 3 minutes au plus.
    // Sans bordereau en mémoire (retour ouvert dans un autre onglet ou navigateur, fréquent sur téléphone), le serveur dit s'il y a un paiement à suivre.
    if (s) setState("waiting");
    let tries = 0;
    const look = async () => {
      tries += 1;
      const r = await orderPaymentStatus(storeSlug, number, token).catch(() => null);
      if (r && !r.online) { clearInterval(timer); setState("idle"); }
      else if (r?.paid) { clearInterval(timer); setPaid(true); setState("idle"); if (s) { const done = { ...s, paid: true }; setSlip(done); finish(done); } }
      else if (r?.failed) { clearInterval(timer); setState("failed"); }
      else if (tries >= 45) { clearInterval(timer); setState("timeout"); }
      else if (r) setState("waiting");
    };
    const timer = setInterval(look, 4000);
    void look();
    return () => clearInterval(timer);
  }, [number, storeSlug, token]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {state === "waiting" && <p role="status" style={{ width: "100%", textAlign: "center", fontWeight: 600 }}>{t("Vérification de votre paiement… Cette page se met à jour toute seule.")}</p>}
      {state === "failed" && <p role="alert" style={{ width: "100%", textAlign: "center", fontWeight: 600, color: "var(--badge)" }}>{t("Le paiement n'a pas abouti. Votre commande est gardée : réessayez, ou réglez à la livraison.")}</p>}
      {state === "timeout" && <p role="status" style={{ width: "100%", textAlign: "center" }}>{t("Paiement pas encore confirmé. Si vous avez validé, il apparaîtra dans quelques minutes ; sinon nous vous appelons.")}</p>}
      {(state === "failed" || state === "timeout") && token && <button type="button" className="sf-btn primary" disabled={busy} onClick={retry}><Icon name="lock" size={16} /> {busy ? t("Ouverture…") : t("Reprendre le paiement")}</button>}
      {note && <p role="alert" className="sf-error" style={{ width: "100%", textAlign: "center" }}>{note}</p>}
      {paid && <p role="status" style={{ width: "100%", textAlign: "center", fontWeight: 600, color: "var(--ok)" }}>{t("Paiement reçu : rien à payer à la livraison.")}</p>}
      {slip && state !== "waiting" && <button type="button" className="sf-btn gold" onClick={() => download(slip, t, lang)}><Icon name="download" size={16} /> {t("Télécharger le bordereau")}</button>}
      {paid && token && <button type="button" className="sf-btn outline" onClick={async () => { const inv = await orderInvoice(storeSlug, number, token).catch(() => null); if (inv) download({ ...inv, trackUrl: slip?.trackUrl ?? `${window.location.host}${base}/suivi-commande` }, t, lang); }}><Icon name="download" size={16} /> {t("Télécharger la facture")}</button>}
    </>
  );
}
