import { CheckoutForm } from "@/components/store/checkout-form";
import { loadFront, type FrontParams } from "@/components/store/ctx";
import { type Live, TemplatePage } from "@/components/store/site";
import { frontCountries } from "@/server/front";

export const metadata = { title: "Commande", robots: { index: false } };

export default async function Checkout({ params, searchParams }: FrontParams & { searchParams: Promise<Live & { article?: string; qte?: string }> }) {
  const ctx = await loadFront(params), { store, cities } = ctx;
  const sp = await searchParams;
  const qty = Number(sp.qte);
  const direct = typeof sp.article === "string" && /^[A-Z0-9-]{3,40}$/.test(sp.article) ? { sku: sp.article, qty: Number.isInteger(qty) && qty > 0 ? qty : 1 } : undefined;
  const page = <CheckoutForm cities={cities} storeSlug={store.slug} countries={await frontCountries()} direct={direct} />;
  return <TemplatePage slug="_commande" {...ctx} live={sp.apercu === "1"} parts={{ page }} />;
}
