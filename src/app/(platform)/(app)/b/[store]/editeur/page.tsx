import { notFound } from "next/navigation";
import { openStore, type StoreParams } from "@/components/platform/store-ctx";
import { StoreEditor } from "@/components/platform/store-editor";
import { displayPhone } from "@/lib/format";
import { CONTACT_MODELS, READY } from "@/lib/ready";
import { defaultSections, isTemplate } from "@/lib/templates";
import { getCatalog, getPages, getPosts, getPromotions } from "@/server/repo";
import { library } from "@/server/tabula";

export const metadata = { title: "Éditeur de site" };

export default async function Editor({ params, searchParams }: StoreParams & { searchParams: Promise<{ page?: string }> }) {
  const { store } = await openStore(params, "site");
  const slug = String((await searchParams).page ?? "");
  const [pages, catalog, lib, posts, promos] = await Promise.all([getPages(store.id), getCatalog(store.id), library(), getPosts(store.id), getPromotions(store.id)]);
  const page = pages.find((p) => p.slug === slug);
  if (slug && !page && !isTemplate(slug)) notFound();
  const sections = page ? page.sections : slug ? defaultSections(slug, store.settings.productPage) : store.sections;
  const product = catalog.products.find((p) => p.status === "active"), sku = product?.variants.find((v) => v.available > 0)?.sku ?? product?.variants[0]?.sku;
  const paths: Record<string, string | null> = { _produit: product ? `/produits/${product.slug}` : null, _commande: `/commande${sku ? `?article=${encodeURIComponent(sku)}` : ""}`, _suivi: "/suivi-commande", _article: posts[0] ? `/blog/${posts[0].slug}` : null, _introuvable: "/_introuvable", _confirmation: "/_confirmation" };
  const preview = slug in paths ? paths[slug]! : isTemplate(slug) ? `/${slug.slice(1)}` : slug && `/${slug}`;
  const titles = new Map(lib.index.map((b) => [b.id, b.title])), label: Record<string, string> = { accueil: "Accueil", blog: "Blog", erreur: "Page introuvable", "a-propos": "À propos", contact: "Contact", livraison: "Livraison", faq: "Questions fréquentes", cgv: "Conditions de vente", mentions: "Mentions légales", confidentialite: "Confidentialité" };
  const model = (id: string, label: string, blocks: string[], thumb?: string) => ({ id, label, thumb, blocks: blocks.map((b) => ({ id: b, title: titles.get(b) ?? lib.blocks[b]?.tree.n ?? "Section" })) });
  const models = slug === "_contact" ? CONTACT_MODELS.map(([name, blocks], i) => model(`contact-${i}`, name, blocks, blocks[0])) : isTemplate(slug) ? [] : Object.entries(lib.pages).map(([id, blocks]) => model(id, label[id] ?? id, blocks));
  const hero = store.sections.find((s) => s.type === "tabula"), match = hero?.type === "tabula" ? lib.index.find((b) => b.id === hero.block)?.header : undefined;
  // `key` : changer de page repart d'un historique neuf.
  return <StoreEditor key={slug} slug={store.slug} page={slug} live={store.status === "active"} pages={pages.filter((p) => !isTemplate(p.slug)).map((p) => ({ slug: p.slug, title: p.title }))} models={models} match={slug ? match : undefined} preview={preview}
    initial={{ sections, theme: store.theme }} contact={{ name: store.name, phone: displayPhone(store.contact.phone), email: store.contact.email, hours: store.contact.hours }}
    cats={[...lib.cats.slice(0, 1), ["bannieres", "Bannières défilantes"], ...lib.cats.slice(1)]} promos={promos.filter((p) => !p.code || p.banner || p.popup).map(({ id, name }) => ({ id, name }))}
    library={[...READY, ...lib.index].map(({ id, cat, title, tags, tone }) => ({ id, cat, title, tags, tone }))}
    products={catalog.products.map((p) => ({ slug: p.slug, name: p.name }))} postCategories={[...new Set(posts.map((p) => p.category))]} categories={catalog.categories.map((c) => ({ path: c.path, name: c.name }))} />;
}
