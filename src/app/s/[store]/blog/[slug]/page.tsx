import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadFront } from "@/components/store/ctx";
import { ProductCard } from "@/components/store/product-card";
import { type Live, TemplatePage } from "@/components/store/site";
import { dateFr } from "@/lib/format";

type P = { params: Promise<{ store: string; slug: string }>; searchParams: Promise<Live> };

export async function generateMetadata({ params }: Pick<P, "params">): Promise<Metadata> {
  const { posts } = await loadFront(params), { slug } = await params, post = posts.find((x) => x.slug === slug);
  return post ? { title: post.title, description: post.excerpt.slice(0, 160), openGraph: { type: "article", title: post.title } } : {};
}

export default async function Article({ params, searchParams }: P) {
  const ctx = await loadFront(params), { base, data, store, posts, t, lang } = ctx, { slug } = await params;
  const post = posts.find((x) => x.slug === slug);
  if (!post) notFound();
  const products = data.products.filter((p) => post.productSlugs.includes(p.slug));
  const jsonLd = { "@context": "https://schema.org", "@type": "Article", headline: post.title, datePublished: post.publishedAt, author: { "@type": "Organization", name: store.name } };
  const page = (
    <div className="sf-wrap">
      <article className="sf-article">
        <Link href={`${base}/blog`} className="sf-muted" style={{ fontSize: 14 }}>← {t("Tous les articles")}</Link>
        <div className="sf-ct"><div className="sf-eyebrow" style={{ marginTop: 20 }}>{post.category}</div><h1 className="sf-h">{post.title}</h1></div>
        <p className="sf-muted" style={{ marginBottom: 28 }}>{dateFr(post.publishedAt, lang)} · {t("{0} min de lecture", post.minutes)}</p>
        {/* HTML issu de Markdown assaini par liste blanche côté serveur (renderMarkdown). */}
        <div className="sf-prose" dangerouslySetInnerHTML={{ __html: post.bodyHtml }} />
        {post.sources.length > 0 && (
          <aside className="sf-panel sf-glass" style={{ marginTop: 32 }}>
            <h2>{t("Sources")}</h2>
            <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6, fontSize: 14 }}>
              {post.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener nofollow" style={{ textDecoration: "underline" }}>{s.title || s.url}</a></li>)}
            </ul>
          </aside>
        )}
      </article>
    </div>
  );
  const cited = products.length > 0 ? (
    <div className="sf-wrap">
        <section className="sf-section" style={{ paddingTop: 0 }}>
          <h2 className="sf-h" style={{ fontSize: 36, marginBottom: 20 }}>{t("Produit cité")}</h2>
          <div className="sf-grid">{products.map((p) => <ProductCard key={p.slug} p={p} />)}</div>
        </section>
    </div>
  ) : null;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <TemplatePage slug="_article" {...ctx} data={{ ...data, tokens: { titre: post.title, categorie: post.category } }} live={(await searchParams).apercu === "1"} parts={{ page, produits: cited }} />
    </>
  );
}
