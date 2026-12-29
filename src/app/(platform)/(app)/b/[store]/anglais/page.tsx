import Link from "next/link";
import { openStore, type StoreParams } from "@/components/platform/store-ctx";
import { TranslationEditor } from "@/components/platform/translation-editor";
import { textsIn } from "@/lib/i18n";
import { isTemplate } from "@/lib/templates";
import { getCatalog, getPages, getPopups, getPosts, getPromotions } from "@/server/repo";
import { pageTexts, productTexts, sectionTexts, withEnglish } from "@/server/texts";

export const metadata = { title: "Version anglaise" };
const GROUPS = { accueil: "Accueil et menu", produits: "Produits", categories: "Catégories", pages: "Pages", articles: "Articles", offres: "Offres et fenêtres" } as const;
type Group = keyof typeof GROUPS;

export default async function English({ params, searchParams }: StoreParams & { searchParams: Promise<{ groupe?: string }> }) {
  const { store, base } = await openStore(params, "site"), asked = (await searchParams).groupe ?? "", group: Group = Object.hasOwn(GROUPS, asked) ? (asked as Group) : "accueil";
  const read: Record<Group, () => Promise<string[]>> = {
    accueil: async () => [...textsIn(store.tagline, store.theme.shop, store.settings.productPage.assure, store.settings.checkout.custom.map((c) => [c.label, c.options])), ...sectionTexts(store.sections)],
    produits: async () => (await getCatalog(store.id)).products.filter((p) => p.status === "active").flatMap(productTexts),
    categories: async () => textsIn((await getCatalog(store.id)).categories.map((c) => [c.name, c.description])),
    pages: async () => (await getPages(store.id)).flatMap((p) => pageTexts(isTemplate(p.slug) ? { ...p, title: "" } : p)),
    articles: async () => textsIn((await getPosts(store.id)).map((p) => [p.title, p.excerpt, p.category, p.bodyMd])),
    offres: async () => textsIn((await getPromotions(store.id)).map((p) => [p.name, p.title, p.message]), (await getPopups(store.id)).map((p) => [p.title, p.message, p.button])),
  };
  const items = await withEnglish(store.id, [...new Set(await read[group]())]);
  return (
    <>
      <div className="nx-head"><div><h1>Version anglaise</h1><p>{store.settings.english ? "Vos clients passent en anglais en un clic. Les boutons et messages sont déjà traduits : ici, seulement vos propres textes." : <>Le bouton FR / EN est désactivé. Réactivez-le dans les <Link href={`${base}/parametres`} className="link">paramètres</Link>.</>}</p></div></div>
      <nav className="nx-segment" aria-label="Contenu">{Object.entries(GROUPS).map(([k, l]) => <Link key={k} href={`${base}/anglais?groupe=${k}`} aria-current={k === group}>{l}</Link>)}</nav>
      <section className="nx-panel"><div className="nx-card"><TranslationEditor key={group} storeSlug={store.slug} items={items} from="site" /></div></section>
    </>
  );
}
