import type { T } from "@/lib/i18n";
import type { Review } from "@/lib/types";

/** Photo de profil, ou la silhouette grise des comptes sans photo. */
export const Face = ({ src }: { src: string | null }) =>
  src ? <img className="face" src={src} alt="" width={44} height={44} loading="lazy" />
    : <svg className="face" viewBox="0 0 44 44" width={44} height={44} aria-hidden="true"><circle cx="22" cy="17.5" r="7.5" /><path d="M6.5 44a15.5 15.5 0 0 1 31 0z" /></svg>;

/** Avis client : photo, nom, badge si l'achat est vérifié, texte, puis la photo envoyée s'il y en a une. */
export function ReviewCard({ r, t, className = "", product }: { r: Review; t: T; className?: string; product?: string }) {
  const sub = [r.city, product].filter(Boolean).join(" · ");
  return (
    <article className={`sf-review ${className}`}>
      <header>
        <Face src={r.avatar} />
        <div>
          <b>{r.name}{r.source === "Achat vérifié" && <svg className="verified" viewBox="0 0 24 24" width={18} height={18} role="img" aria-label={t("Achat vérifié")}><title>{t("Achat vérifié")}</title><path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" /><path d="m8.5 12.2 2.4 2.4 4.6-4.9" /></svg>}</b>
          {sub && <small>{sub}</small>}
        </div>
      </header>
      <div className="stars" role="img" aria-label={t("{0} sur 5", r.rating)}>{"★".repeat(r.rating)}<span>{"★".repeat(5 - r.rating)}</span></div>
      <p>{r.text}</p>
      {r.photo && <img src={r.photo} alt={t("Photo envoyée par {0}", r.name)} loading="lazy" />}
    </article>
  );
}
