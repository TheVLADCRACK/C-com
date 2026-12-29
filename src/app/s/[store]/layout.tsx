import type { Metadata } from "next";
import { StoreProvider, type CatalogItem } from "@/components/store/cart";
import { CartDrawer } from "@/components/store/cart-view";
import { loadFront, type FrontParams } from "@/components/store/ctx";
import { StoreFooter } from "@/components/store/footer";
import { StoreHeader } from "@/components/store/header";
import { PromoLayer } from "@/components/store/promo";
import { SourceCapture } from "@/components/store/source";
import { Tracking } from "@/components/store/tracking";
import { isDark, themeVars } from "@/lib/tabula";
import { frontCountries, frontPageLinks } from "@/server/front";
import "@/styles/store.css";
import "@/styles/tabula.css";

export async function generateMetadata({ params }: FrontParams): Promise<Metadata> {
  const { store } = await loadFront(params);
  return {
    title: { default: [store.name, store.tagline].filter(Boolean).join(" · "), template: `%s | ${store.name}` },
    description: `${store.name}${store.tagline && ` : ${store.tagline}`}. Livraison au Cameroun, paiement à la livraison.`,
    icons: { icon: store.favicon, apple: store.logo },
    openGraph: { siteName: store.name, locale: "fr_CM", type: "website" },
  };
}

export default async function StoreLayout({ params, children }: FrontParams & { children: React.ReactNode }) {
  const { store, base, data, promos, now } = await loadFront(params), [pages, countries] = await Promise.all([frontPageLinks(store.id), frontCountries()]);
  const catalog: CatalogItem[] = data.products.flatMap((p) =>
    p.variants.map((v) => ({ sku: v.sku, productSlug: p.slug, productName: p.name, variantTitle: v.title, category: p.categoryPath, price: v.price, available: v.available, image: p.images[0]?.src ?? null })),
  );
  return (
    <div className="sf" style={themeVars(store.theme) as React.CSSProperties} data-header={store.theme.shop?.header ?? "flottant"} data-look={store.theme.shop?.look} data-heading={store.theme.headingFont} data-dark={isDark(store.theme.colors.bg) || undefined}>
      <StoreProvider base={base} storeSlug={store.slug} catalog={catalog} promos={promos} shop={store.theme.shop}>
        <PromoLayer promos={promos} at={now} />
        <StoreHeader name={store.name} logo={store.logo} />
        <main>{children}</main>
        <StoreFooter store={store} base={base} pages={pages} online={countries.length > 0} />
        <CartDrawer />
        <Tracking ids={store.tracking} />
        <SourceCapture storeSlug={store.slug} />
      </StoreProvider>
    </div>
  );
}
