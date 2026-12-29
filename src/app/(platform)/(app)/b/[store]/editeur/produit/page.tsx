import Link from "next/link";
import { ProductPageEditor } from "@/components/platform/product-page-editor";
import { loadStore, type StoreParams } from "@/components/platform/store-ctx";
import { Icon } from "@/components/ui/icons";

export const metadata = { title: "Boutons d'achat et garanties" };

export default async function ProductTemplate({ params }: StoreParams) {
  const { store, base, products } = await loadStore(params, "site");
  const sample = products.find((p) => p.status === "active");
  return (
    <>
      <div className="nx-head">
        <Link href={`${base}/produits`} className="nx-btn icon" aria-label="Retour aux produits"><Icon name="arrowLeft" size={16} /></Link>
        <div><h1>Boutons d'achat et garanties</h1><p>Communs à toutes les fiches produit.</p></div>
        <div className="actions"><Link className="nx-btn" href={`${base}/editeur?page=_produit`}><Icon name="layout" size={16} /> Composer la fiche</Link>{sample && <a className="nx-btn" href={`/s/${store.slug}/produits/${sample.slug}`} target="_blank" rel="noopener"><Icon name="eye" size={16} /> Voir un exemple</a>}</div>
      </div>
      <ProductPageEditor storeSlug={store.slug} initial={store.settings.productPage} />
    </>
  );
}
