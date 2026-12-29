import { CartView } from "@/components/store/cart-view";
import { loadFront, type FrontParams } from "@/components/store/ctx";
import { type Live, TemplatePage } from "@/components/store/site";

export const metadata = { title: "Panier", robots: { index: false } };

export default async function CartPage({ params, searchParams }: FrontParams & { searchParams: Promise<Live> }) {
  const ctx = await loadFront(params);
  return <TemplatePage slug="_panier" {...ctx} live={(await searchParams).apercu === "1"} parts={{ page: <CartView /> }} />;
}
