import { type T, translator } from "@/lib/i18n";

export const NotFoundText = ({ home = "./", t = translator(null) }: { home?: string; t?: T }) => (
  <div className="sf-page">
    <div className="sf-wrap">
      <div className="sf-empty sf-glass">
        <h1 className="sf-h" style={{ fontSize: "clamp(36px, 7vw, 64px)" }}>{t("Introuvable")}</h1>
        <p className="sf-muted">{t("Cette page n'existe pas ou n'est plus disponible.")}</p>
        <a href={home} className="sf-btn primary">{t("Retour à l'accueil")}</a>
      </div>
    </div>
  </div>
);
