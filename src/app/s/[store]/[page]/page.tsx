import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadFront } from "@/components/store/ctx";
import { Site, TemplatePage } from "@/components/store/site";
import { NotFoundText } from "@/components/store/not-found-text";
import { isTemplate } from "@/lib/templates";
import { frontPage } from "@/server/front";
import { etaText } from "@/lib/format";
import { renderMarkdown } from "@/server/content";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

type P = { params: Promise<{ store: string; page: string }>; searchParams: Promise<{ apercu?: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { store, t } = await loadFront(params);
  const { page: slug } = await params, page = isTemplate(slug) ? null : await frontPage(store.id, slug);
  return page ? { title: t(page.title) } : {};
}

export default async function InfoPage({ params, searchParams }: P) {
  const ctx = await loadFront(params), { store, cities, base, data, t, dict, money } = ctx, { page: slug } = await params, live = (await searchParams).apercu === "1";
  // Pages sans adresse propre (404, merci) : visibles ici pour l'éditeur seulement.
  if (live && slug === "_introuvable") return <TemplatePage slug={slug} {...ctx} live parts={{ page: <NotFoundText /> }} />;
  if (live && slug === "_confirmation") return <TemplatePage slug={slug} {...ctx} live parts={{ page: <div className="sf-page"><div className="sf-wrap"><div className="sf-empty sf-glass"><strong>Merci, votre commande est enregistrée</strong><p className="sf-muted">Le numéro, les étapes et le bordereau du client s'affichent ici.</p></div></div></div> }} />;
  const page = isTemplate(slug) ? null : await frontPage(store.id, slug);
  if (!page) notFound();
  if (live || page.sections.length) return <Site sections={page.sections} data={data} base={base} live={live} />;
  const table = `<table><thead><tr><th>${t("Ville")}</th><th>${t("Frais")}</th><th>${t("Délai")}</th></tr></thead><tbody>${cities.map((c) => `<tr><td>${esc(c.name)}</td><td>${c.fee ? money(c.fee) : t("Offerte")}</td><td>${etaText(c.etaMin, c.etaMax, t)}</td></tr>`).join("")}</tbody></table>`;
  // Noms de villes saisis dans l'admin : échappés avant insertion dans le HTML.
  const html = (dict?.[page.bodyMd] ? renderMarkdown(dict[page.bodyMd]!) : page.bodyHtml).replace(/<p>\{\{DELIVERY_TABLE\}\}<\/p>/, table);
  return (
    <div className="sf-wrap">
      <article className="sf-article">
        <h1 className="sf-h">{t(page.title)}</h1>
        <div className="sf-prose" style={{ marginTop: 24 }} dangerouslySetInnerHTML={{ __html: html }} />
      </article>
    </div>
  );
}
