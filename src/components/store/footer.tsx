import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import type { T } from "@/lib/i18n";
import type { Store } from "@/lib/types";

const LEGAL = ["cgv", "confidentialite", "mentions-legales"], ABOUT = ["a-propos"];

/** Pied de page du modèle Shop + couche de confiance (moyens de paiement, liens de politique). */
export function StoreFooter({ store, base, pages, online, cart, t }: { t: T; /** Panier utilisé par la boutique. */ cart: boolean; store: Store; base: string; pages: { slug: string; title: string }[]; online: boolean }) {
  const col = (title: string, items: [string, string][]) => (
    <div>
      <h2>{title}</h2>
      <ul>{items.map(([label, href]) => <li key={href + label}><Link href={`${base}${href}`}>{label}</Link></li>)}</ul>
    </div>
  );
  const legal = pages.filter((p) => LEGAL.includes(p.slug)), about = pages.filter((p) => ABOUT.includes(p.slug)), help = pages.filter((p) => ![...LEGAL, ...ABOUT].includes(p.slug));
  const link = (p: { slug: string; title: string }): [string, string] => [p.title, `/${p.slug}`];
  const social = ([["facebook", store.social.facebook], ["instagram", store.social.instagram], ["tiktok", store.social.tiktok]] as const).filter(([, url]) => /^https:\/\//.test(url));
  return (
    <footer className="sf-footer">
      <div className="sf-wrap">
        <div className="cols">
          {col(t("À propos"), [...about.map(link), ["Blog", "/blog"], ["Contact", "/contact"]])}
          {help.length > 0 && col(t("Aide"), help.map(link))}
          {col(t("Commande"), [[t("Suivre ma commande"), "/suivi-commande"], ["Shop", "/shop"], ...(cart ? [[t("Panier"), "/panier"] as [string, string]] : [])])}
          <div className="sf-social">
            {social.length > 0 && (
              <>
                <small>{t("Réseaux sociaux")}</small>
                <div>{social.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noopener noreferrer" aria-label={name}><Icon name={name} size={16} /></a>)}</div>
              </>
            )}
            <small style={{ marginTop: social.length ? 16 : 0 }}>{t("Paiements acceptés")}</small>
            <div className="sf-paylogos"><span>{t("Espèces à la livraison")}</span>{online && <><span>Mobile Money</span><span>{t("Carte")}</span></>}</div>
          </div>
        </div>
        <div className="bottom">
          <span>© {new Date().getFullYear()} {store.name}. {t("Tous droits réservés.")}</span>
          <nav aria-label={t("Informations légales")}>
            {legal.map((p) => <Link key={p.slug} href={`${base}/${p.slug}`}>{p.title}</Link>)}
          </nav>
        </div>
      </div>
    </footer>
  );
}
