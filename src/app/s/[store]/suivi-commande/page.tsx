import Link from "next/link";
import { loadFront, titled, type FrontParams } from "@/components/store/ctx";
import { type Live, TemplatePage } from "@/components/store/site";
import { COUNTRY, inCur, localTotal, mobileOf } from "@/lib/countries";
import { clientIpHash, rateLimit, signValue } from "@/lib/security";
import { findOrderForTracking } from "@/server/repo";
import { dateTimeFr } from "@/lib/format";

export const generateMetadata = titled("Suivi de commande", { robots: { index: false } });

const STEPS = [
  { key: "pending", label: "Reçue" },
  { key: "confirmed", label: "Confirmée" },
  { key: "processing", label: "En préparation" },
  { key: "packed", label: "En livraison" },
  { key: "completed", label: "Livrée" },
];

export default async function Tracking({ params, searchParams }: FrontParams & { searchParams: Promise<Live & { numero?: string; tel?: string }> }) {
  const ctx = await loadFront(params), { store, base, t, lang, country } = ctx;
  const sp = await searchParams;
  const number = (sp.numero ?? "").trim().toUpperCase();
  // Le numéro est lu selon chaque pays livré : la commande a pu partir d'un autre pays que celui choisi ici.
  const phones = [...new Set([country, ...store.settings.countries].map((c) => mobileOf((sp.tel ?? "").slice(0, 30), c)).filter((x) => x !== null))];
  // Numéro ET téléphone exigés : jamais de lecture par simple identifiant ; 20 recherches par heure et par IP.
  const limited = number && phones.length ? !(await rateLimit(`track:${await clientIpHash()}`, 20, 3600)) : false;
  const match = number && phones.length && !limited ? await findOrderForTracking(store.id, number, phones) : null;
  const idx = match ? STEPS.findIndex((s) => s.key === match.status) : -1;
  const page = (
    <div className="sf-page">
      <div className="sf-wrap" style={{ maxWidth: 760 }}>
        <h1 className="sf-h sf-ct">{t("Suivi de commande")}</h1>
        <form className="sf-panel sf-glass" style={{ marginTop: 24 }}>
          <div className="sf-two">
            <label className="sf-field"><span>{t("Numéro de commande")}</span><input className="sf-input" name="numero" defaultValue={number} required /></label>
            <label className="sf-field"><span>{t("Téléphone utilisé")}</span><input className="sf-input" name="tel" inputMode="tel" defaultValue={sp.tel ?? ""} placeholder={COUNTRY[country]!.sample} required /></label>
          </div>
          <button className="sf-btn primary" type="submit">{t("Voir ma commande")}</button>
        </form>
        {limited && <p className="sf-panel sf-glass" style={{ marginTop: 16 }} role="status">{t("Trop de recherches. Réessayez dans une heure.")}</p>}
        {number && !match && !limited && <p className="sf-panel sf-glass" style={{ marginTop: 16 }} role="status">{t("Aucune commande ne correspond à ce numéro et à ce téléphone. Vérifiez les deux informations.")}</p>}
        {match && (
          <section className="sf-panel sf-glass" style={{ marginTop: 16 }} aria-live="polite">
            <h2>{t("Commande")} {match.number}</h2>
            {match.status === "returned" ? <p>{t("Cette commande a été retournée et remboursée.")}</p> : match.status === "cancelled" ? (
              <p>{t("Cette commande a été annulée. Contactez-nous si vous pensez qu'il s'agit d'une erreur.")}</p>
            ) : (
              <div className="sf-steps">{STEPS.map((s, i) => <span key={s.key} data-done={i <= idx}>{t(s.label)}</span>)}</div>
            )}
            <div className="sf-sum">
              <span className="sf-muted">{t("Passée le")}</span><span>{dateTimeFr(match.placed_at.toISOString(), lang)}</span>
              <span className="sf-muted">{t("Livraison")}</span><span>{match.city}</span>
              <span className="sf-muted">{t("Paiement")}</span><span>{t(match.payment_status === "paid" ? "Payé" : match.payment_status === "refunded" ? "Remboursé" : match.status === "cancelled" ? "Rien à payer" : "À régler à la livraison")}</span>
              <span className="total">{t("Total")}</span><span className="total sf-price">{inCur(localTotal(match, match.cur), match.cur)}</span>
            </div>
          </section>
        )}
        {match && match.to_review.length > 0 && (
          <section className="sf-panel sf-glass" style={{ marginTop: 16 }}>
            <h2>{t("Donnez votre avis")}</h2>
            <p className="sf-muted">{match.to_review.map((x) => t(x.name)).join(", ")}</p>
            <Link className="sf-btn primary" href={`${base}/avis/${match.number}?t=${signValue(`avis:${store.id}:${match.number}`)}`}>{t("Donner mon avis")}</Link>
          </section>
        )}
      </div>
    </div>
  );
  return <TemplatePage slug="_suivi" {...ctx} live={sp.apercu === "1"} parts={{ page }} />;
}
