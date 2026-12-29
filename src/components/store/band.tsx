"use client";
import { useStore } from "./cart";
import { SubscribeForm } from "./subscribe-form";

/** Bandeau sombre du modèle Shop (« Ready to get our new stuff? ») : inscription WhatsApp avec consentement explicite. */
export function NewsBand({ storeName, tagline }: { storeName: string; tagline: string }) {
  const { t } = useStore();
  return (
    <section className="sf-band sf-dark">
      <div>
        <h2 className="sf-t">{t("Prêt à découvrir nos nouveautés ?")}</h2>
        <SubscribeForm id="band-wa" button={t("Envoyer")} />
      </div>
      <div>
        <h3>{storeName}</h3>
        <p className="sf-muted" style={{ fontSize: 14 }}>{tagline && `${tagline}. `}{t("Laissez votre numéro WhatsApp pour être prévenu des prochaines arrivées.")}</p>
      </div>
    </section>
  );
}
