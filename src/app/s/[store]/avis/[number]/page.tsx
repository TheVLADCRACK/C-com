import { loadFront, titled } from "@/components/store/ctx";
import { ReviewForm } from "@/components/store/review-form";
import { checkSignedValue } from "@/lib/security";
import { getReviewable } from "@/server/repo";

export const generateMetadata = titled("Votre avis", { robots: { index: false }, referrer: "no-referrer" });

/** Lien personnel envoyé au client livré : signé par le serveur, il n'ouvre que l'avis de cette commande. */
export default async function ReviewPage({ params, searchParams }: { params: Promise<{ store: string; number: string }>; searchParams: Promise<{ t?: string }> }) {
  const { store, t } = await loadFront(params), { number } = await params, token = String((await searchParams).t ?? "").slice(0, 64);
  const items = /^[A-Z]{1,3}-\d{4}-\d{6}$/.test(number) && checkSignedValue(`avis:${store.id}:${number}`, token) ? await getReviewable(store.id, number) : [];
  const left = items.filter((x) => !x.done);
  return (
    <div className="sf-page"><div className="sf-wrap" style={{ maxWidth: 640 }}>
      {left.length ? <ReviewForm number={number} token={token} firstName={left[0]!.first_name} lastName={left[0]!.last_name} items={left.map((x) => ({ slug: x.slug, name: t(x.name), image: x.image }))} />
        : <div className="sf-panel sf-glass sf-reviewcard"><h1 className="sf-h">{items.length ? t("Merci pour votre avis") : t("Ce lien n'est pas valable")}</h1><p className="sf-muted">{items.length ? t("Il est déjà en ligne et aide les prochains clients.") : t("Il s'ouvre une fois la commande livrée. Demandez-nous un nouveau lien si besoin.")}</p></div>}
    </div></div>
  );
}
