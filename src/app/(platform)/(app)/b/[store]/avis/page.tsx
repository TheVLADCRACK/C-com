import { ReviewsAdmin } from "@/components/platform/reviews-admin";
import { getReviews } from "@/server/repo";
import { loadStore, type StoreParams } from "@/components/platform/store-ctx";

export const metadata = { title: "Avis clients" };

export default async function Reviews({ params }: StoreParams) {
  const { store, products } = await loadStore(params, "commandes");
  const reviews = await getReviews(store);
  return (
    <>
      <div className="nx-head"><div><h1>Avis clients</h1><p>Un client livré peut donner son avis depuis le suivi de sa commande : relisez-le, puis publiez-le. Vous pouvez aussi recopier ceux reçus par WhatsApp ou par appel, avec leur accord.</p></div></div>
      <ReviewsAdmin storeSlug={store.slug} initial={reviews.filter((r) => r.storeSlug === store.slug)} products={products.map(({ slug, name }) => ({ slug, name }))} />
    </>
  );
}
