export const NotFoundText = ({ home = "./" }: { home?: string }) => (
  <div className="sf-page">
    <div className="sf-wrap">
      <div className="sf-empty sf-glass">
        <h1 className="sf-h" style={{ fontSize: "clamp(36px, 7vw, 64px)" }}>Introuvable</h1>
        <p className="sf-muted">Cette page n'existe pas ou n'est plus disponible.</p>
        <a href={home} className="sf-btn primary">Retour à l'accueil</a>
      </div>
    </div>
  </div>
);
