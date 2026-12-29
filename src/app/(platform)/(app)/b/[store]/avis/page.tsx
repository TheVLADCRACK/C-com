import { ReviewsAdmin } from "@/components/platform/reviews-admin";
import { getReviews } from "@/server/repo";
import { loadStore, type StoreParams } from "@/components/platform/store-ctx";

export const metadata = { title: "Avis clients" };

export default async function Reviews({ params }: StoreParams) {
  const { store, products } = await loadStore(params, "commandes");
  const reviews = await getReviews(store);
  return (
    <>
      <div className="nx-head"><div><h1>Avis clients</h1><p>Sur une commande livrée, « Demander un avis » envoie au client son lien personnel. Son avis paraît aussitôt avec la mention « Achat vérifié » ; vous pouvez le masquer. Vous pouvez aussi recopier un avis reçu autrement, avec l'accord du client.</p></div></div>
      <ReviewsAdmin storeSlug={store.slug} initial={reviews.filter((r) => r.storeSlug === store.slug)} products={products.map(({ slug, name }) => ({ slug, name }))} />
    </>
  );
}
