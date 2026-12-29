import { notFound } from "next/navigation";
import { EnglishPanel } from "@/components/platform/translation-editor";
import { pageTexts, withEnglish } from "@/server/texts";
import { ContentEditor } from "@/components/platform/content-editor";
import { openStore } from "@/components/platform/store-ctx";
import { savePage } from "@/server/actions/settings";
import { deletePage } from "@/server/actions/site";
import { getPageBySlug } from "@/server/repo";

export default async function PageEdit({ params }: { params: Promise<{ store: string; slug: string }> }) {
  const { store, base } = await openStore(params, "site");
  const { slug } = await params;
  const page = await getPageBySlug(store.id, slug);
  if (!page) notFound();
  return (
    <ContentEditor kind="page" back={`${base}/pages`} title={page.title} url={`/s/${store.slug}/${page.slug}`} body={page.bodyMd} action={savePage.bind(null, store.slug, slug)}
      extra={<>{store.settings.english && <EnglishPanel storeSlug={store.slug} from="site" items={await withEnglish(store.id, pageTexts(page))} />}<form action={deletePage.bind(null, store.slug, slug)}><button className="nx-btn danger" type="submit">Supprimer cette page</button></form></>}
      composed={page.sections.length > 0}
      side={page.bodyMd.includes("{{DELIVERY_TABLE}}") ? <p className="nx-alert"><code>{"{{DELIVERY_TABLE}}"}</code> affiche automatiquement le tableau des villes, frais et délais.</p> : undefined} />
  );
}
