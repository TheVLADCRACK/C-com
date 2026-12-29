import { CheckoutEditor } from "@/components/platform/checkout-editor";
import { openStore, type StoreParams } from "@/components/platform/store-ctx";

export const metadata = { title: "Formulaire de commande" };

export default async function CheckoutPage({ params }: StoreParams) {
  const { store } = await openStore(params, "reglages");
  return (
    <>
      <div className="nx-head"><div><h1>Formulaire de commande</h1><p>Moins il y a de champs, plus vos clients vont au bout. Les réponses s'affichent sur chaque commande.</p></div></div>
      <CheckoutEditor storeSlug={store.slug} initial={store.settings.checkout} />
    </>
  );
}
