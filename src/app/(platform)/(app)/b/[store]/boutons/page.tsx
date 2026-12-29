import Link from "next/link";
import { ProductPageEditor } from "@/components/platform/product-page-editor";
import { loadStore, type StoreParams } from "@/components/platform/store-ctx";
import { Icon } from "@/components/ui/icons";

export const metadata = { title: "Boutons de commande" };

export default async function ProductTemplate({ params }: StoreParams) {
  const { store, base, products } = await loadStore(params, "reglages");
  const sample = products.find((p) => p.status === "active");
  return (
    <>
      <div className="nx-head">
        <div><h1>Boutons de commande</h1><p>Panier, commande rapide, WhatsApp et garanties, pour toute la boutique.</p></div>
        <div className="actions"><Link className="nx-btn" href={`${base}/editeur?page=_produit`}><Icon name="layout" size={16} /> Composer la fiche</Link>{sample && <a className="nx-btn" href={`/s/${store.slug}/produits/${sample.slug}`} target="_blank" rel="noopener"><Icon name="eye" size={16} /> Voir un exemple</a>}</div>
      </div>
      <ProductPageEditor storeSlug={store.slug} initial={store.settings.productPage} />
    </>
  );
}
