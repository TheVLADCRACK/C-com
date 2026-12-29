import Link from "next/link";
import { NewsBand } from "@/components/store/band";
import { Carousel } from "@/components/store/carousel";
import { loadFront, titled, type FrontParams } from "@/components/store/ctx";
import { ProductCard } from "@/components/store/product-card";
import { type Live, TemplatePage } from "@/components/store/site";
import { Icon, type IconName } from "@/components/ui/icons";

export const generateMetadata = titled("Shop");

const PER_PAGE = 9;
const ICONS: Record<string, IconName> = { energie: "zap", maison: "store", beaute: "sparkle" };

type SP = { categorie?: string; tri?: string; page?: string } & Live;

export default async function Shop({ params, searchParams }: FrontParams & { searchParams: Promise<SP> }) {
  const ctx = await loadFront(params), { store, base, data, t } = ctx;
  const sp = await searchParams;
  const cat = data.categories.find((c) => c.path === sp.categorie);
  let list = data.products.filter((p) => !cat || p.categoryPath === cat.path || p.categoryPath.startsWith(`${cat.path}/`));
  if (sp.tri === "promotions") list = list.filter((p) => p.variants.some((v) => v.compareAt));
  if (sp.tri === "ventes") list = [...list].sort((a, b) => data.best.indexOf(a.slug) - data.best.indexOf(b.slug));
  if (sp.tri === "nouveautes") list = [...list].reverse();
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(sp.page) || 1));
  const shown = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const href = (patch: Partial<SP>) => {
    const q = new URLSearchParams(Object.entries({ categorie: sp.categorie, tri: sp.tri, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `${base}/shop${q.size ? `?${q}` : ""}`;
  };
  const roots = data.categories.filter((c) => !c.parentPath);
  const filters: { key: string; label: string; icon: IconName }[] = [
    { key: "nouveautes", label: t("Nouveautés"), icon: "sparkle" },
    { key: "ventes", label: t("Meilleures ventes"), icon: "star" },
    { key: "promotions", label: t("En promotion"), icon: "tag" },
  ];
  const nums = Array.from({ length: pages }, (_, i) => i + 1);
  const grid = (
    <>
      {store.heroImage && (
        <section className="sf-shophero sf-ct" aria-hidden="true">
          <div className="bg" style={{ backgroundImage: `url(${store.heroImage})` }} />
          <div className="giant">Shop</div>
        </section>
      )}
      <div className="sf-wrap">
        <div className="sf-shopbar">
          <h1 className="sf-t sf-ct">{cat ? cat.name : t("Tout ce qu'il vous faut")}</h1>
          <form action={`${base}/recherche`} role="search">
            <Icon name="search" size={16} />
            <label className="sr-only" htmlFor="shop-q">{t("Rechercher")}</label>
            <input id="shop-q" name="q" placeholder={t("Rechercher sur {0}", store.name)} />
            <button className="sf-btn primary" type="submit">{t("Rechercher")}</button>
          </form>
        </div>
        <div className="sf-shop">
          <nav className="sf-tree" aria-label={t("Catégories")}>
            <h2>{t("Catégories")}</h2>
            <Link href={href({ categorie: undefined, page: undefined })} aria-current={!cat && !sp.tri ? "page" : undefined}>
              <Icon name="box" size={16} /> {t("Tous les produits")} <span className="sf-count">{data.products.length}</span>
            </Link>
            {roots.map((r) => {
              const kids = data.categories.filter((c) => c.parentPath === r.path);
              return (
                <div key={r.path} style={{ display: "contents" }}>
                  <Link href={href({ categorie: r.path, page: undefined })} aria-current={cat?.path === r.path ? "page" : undefined}>
                    <Icon name={ICONS[r.slug] ?? "tag"} size={16} /> {r.name}
                  </Link>
                  {kids.length > 0 && (
                    <div className="kids">
                      {kids.map((c) => <Link key={c.path} href={href({ categorie: c.path, page: undefined })} aria-current={cat?.path === c.path ? "page" : undefined}>{c.name}</Link>)}
                    </div>
                  )}
                </div>
              );
            })}
            <hr />
            {filters.map((f) => (
              <Link key={f.key} href={href({ tri: sp.tri === f.key ? undefined : f.key, page: undefined })} aria-current={sp.tri === f.key ? "page" : undefined}>
                <Icon name={f.icon} size={16} /> {f.label} <Icon name="chevron" size={14} className="chev" />
              </Link>
            ))}
          </nav>
          <div>
            {shown.length ? (
              <div className="sf-grid">{shown.map((p, i) => <ProductCard key={p.slug} p={p} priority={i < 3} />)}</div>
            ) : (
              <div className="sf-empty sf-glass"><strong>{t("Aucun produit pour ce filtre pour le moment.")}</strong><Link href={`${base}/shop`} className="sf-btn light">{t("Voir tous les produits")}</Link></div>
            )}
            <nav className="sf-pager" aria-label="Pagination">
              <Link href={href({ page: String(page - 1) })} aria-disabled={page <= 1}><Icon name="arrowLeft" size={15} /> {t("Précédent")}</Link>
              <span className="nums">{nums.map((n) => <Link key={n} href={href({ page: String(n) })} aria-current={n === page ? "page" : undefined}>{n}</Link>)}</span>
              <Link href={href({ page: String(page + 1) })} aria-disabled={page >= pages}>{t("Suivant")} <Icon name="arrowRight" size={15} /></Link>
            </nav>
          </div>
        </div>
      </div>
    </>
  );
  const parts = {
    page: grid,
    recommandations: data.products.length ? <div className="sf-wrap"><Carousel title={t("Nos recommandations")}>{data.products.map((p) => <ProductCard key={p.slug} p={p} />)}</Carousel></div> : null,
    inscription: <div className="sf-wrap"><NewsBand storeName={store.name} tagline={store.tagline.replace(/\.$/, "")} /></div>,
  };
  const name = cat?.name ?? t("Boutique");
  return <TemplatePage slug="_shop" {...ctx} data={{ ...data, tokens: { titre: name, categorie: name, chemin: cat?.path ?? "" } }} live={sp.apercu === "1"} parts={parts} />;
}
