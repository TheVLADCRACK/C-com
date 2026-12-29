import type { Metadata } from "next";
import { StoreProvider, type CatalogItem } from "@/components/store/cart";
import { CartDrawer } from "@/components/store/cart-view";
import { loadFront, type FrontParams } from "@/components/store/ctx";
import { StoreFooter } from "@/components/store/footer";
import { StoreHeader } from "@/components/store/header";
import { PromoLayer } from "@/components/store/promo";
import { SourceCapture } from "@/components/store/source";
import { Tracking } from "@/components/store/tracking";
import { COUNTRY } from "@/lib/countries";
import { storeUrl } from "@/lib/site";
import { isDark, themeVars } from "@/lib/tabula";
import { frontCountries, frontPageLinks } from "@/server/front";
import "@/styles/store.css";
import "@/styles/tabula.css";

export async function generateMetadata({ params }: FrontParams): Promise<Metadata> {
  const { store, t, lang, country } = await loadFront(params);
  return {
    metadataBase: new URL(new URL(storeUrl(store)).origin),
    title: { default: [store.name, store.tagline].filter(Boolean).join(" · "), template: `%s | ${store.name}` },
    description: `${store.name}${store.tagline && ` : ${store.tagline}`}. ${t("Livraison : {0}. Paiement à la livraison.", COUNTRY[country]![lang === "en" ? "en" : "name"])}`,
    icons: { icon: store.favicon, apple: store.logo },
    openGraph: { siteName: store.name, locale: lang === "en" ? "en_GB" : "fr_FR", type: "website" },
  };
}

export default async function StoreLayout({ params, children }: FrontParams & { children: React.ReactNode }) {
  const { store, buy, base, data, promos, popups, now, lang, dict, t, cur, country, countries, hasCode } = await loadFront(params), [pages, pay] = await Promise.all([frontPageLinks(store.id), frontCountries()]);
  const catalog: CatalogItem[] = data.products.flatMap((p) =>
    p.variants.map((v) => ({ sku: v.sku, productSlug: p.slug, productName: p.name, variantTitle: v.title, category: p.categoryPath, companion: p.companion, price: v.price, available: v.available, image: p.images[0]?.src ?? null })),
  );
  return (
    <div className="sf" lang={lang} style={themeVars(store.theme) as React.CSSProperties} data-header={store.theme.shop?.header ?? "flottant"} data-look={store.theme.shop?.look} data-heading={store.theme.headingFont} data-dark={isDark(store.theme.colors.bg) || undefined}>
      <StoreProvider base={base} storeSlug={store.slug} catalog={catalog} promos={promos} visitor={{ lang, dict, cur, country, countries, english: store.settings.english, hasCode, buy }} shop={store.theme.shop}>
        <PromoLayer promos={promos} popups={popups} at={now} />
        <StoreHeader name={store.name} logo={store.logo} />
        <main>{children}</main>
        <StoreFooter store={store} base={base} pages={pages.map((p) => ({ ...p, title: t(p.title) }))} online={pay.length > 0} cart={buy.cart} t={t} />
        <CartDrawer />
        <Tracking ids={store.tracking} />
        <SourceCapture storeSlug={store.slug} />
      </StoreProvider>
    </div>
  );
}
