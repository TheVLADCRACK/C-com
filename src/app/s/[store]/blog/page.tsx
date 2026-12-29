import Link from "next/link";
import { loadFront, type FrontParams } from "@/components/store/ctx";
import { type Live, TemplatePage } from "@/components/store/site";
import { Icon } from "@/components/ui/icons";
import { dateFr } from "@/lib/format";

export const generateMetadata = async ({ params }: FrontParams) => { const { t } = await loadFront(params); return { title: t("Conseils et guides"), description: t("Guides pratiques : énergie, maison, soins. Des réponses vérifiées, sans promesse exagérée.") }; };

export default async function Blog({ params, searchParams }: FrontParams & { searchParams: Promise<Live> }) {
  const ctx = await loadFront(params), { base, posts, t, lang } = ctx;
  const [first, ...rest] = posts;
  const page = (
    <div className="sf-page">
      <div className="sf-wrap">
        <div className="sf-pagehead sf-ct"><div className="sf-eyebrow">{t("Le blog")}</div><h1 className="sf-h" style={{ marginTop: 8 }}>{t("Conseils et guides")}</h1></div>
        {first && (
          <Link href={`${base}/blog/${first.slug}`} className="sf-band sf-dark" style={{ marginTop: 28 }}>
            <div><span className="sf-eyebrow">{first.category}</span><h2 className="sf-h" style={{ marginTop: 10 }}>{first.title}</h2></div>
            <div><p className="sf-muted">{first.excerpt}</p><span className="sf-link" style={{ marginTop: 16 }}>{t("Lire l'article")} <Icon name="arrowRight" size={14} /></span></div>
          </Link>
        )}
        <div className="sf-posts" style={{ marginTop: 22 }}>
          {rest.map((p) => (
            <Link key={p.slug} href={`${base}/blog/${p.slug}`} className="sf-post sf-glass">
              <span className="sf-eyebrow">{p.category}</span>
              <h3>{p.title}</h3>
              <p className="sf-muted" style={{ fontSize: 14 }}>{p.excerpt.slice(0, 130)}…</p>
              <footer><span className="sf-muted">{dateFr(p.publishedAt, lang)} · {p.minutes} min</span><Icon name="arrowRight" size={16} /></footer>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
  return <TemplatePage slug="_blog" {...ctx} live={(await searchParams).apercu === "1"} parts={{ page }} />;
}
