import Link from "next/link";
import { SearchBox } from "@/components/platform/search-box";
import { openStore, type StoreParams } from "@/components/platform/store-ctx";
import { Icon } from "@/components/ui/icons";
import { fold } from "@/lib/crm";
import { getCatalog } from "@/server/repo";
import { xaf } from "@/lib/format";

export const metadata = { title: "Produits" };

const TABS = [["", "Tous"], ["active", "En ligne"], ["draft", "Brouillons"], ["archived", "Archivés"]] as const;
const STATUS = { active: ["En ligne", "ok"], draft: ["Brouillon", "off"], archived: ["Archivé", "off"] } as const;

export default async function Products({ params, searchParams }: StoreParams & { searchParams: Promise<{ statut?: string; q?: string }> }) {
  const { store, base } = await openStore(params, "catalogue");
  const sp = await searchParams, tab = TABS.find(([k]) => k === sp.statut)?.[0] ?? "", q = String(sp.q ?? "").trim().slice(0, 60);
  const { products: all, categories } = await getCatalog(store.id, tab === "archived"), low = store.settings.lowStock;
  const products = all.filter((p) => (!tab || p.status === tab) && (!q || fold(`${p.name} ${p.variants.map((v) => v.sku).join(" ")}`).includes(fold(q))));
  return (
    <>
      <div className="nx-head">
        <div><h1>Produits</h1><p>{products.length} produit{products.length > 1 ? "s" : ""}, {products.reduce((n, p) => n + p.variants.length, 0)} variantes.</p></div>
        <div className="actions"><Link className="nx-btn" href={`${base}/editeur?page=_produit`}><Icon name="layout" size={16} /> Modèle de page produit</Link>
          <Link className="nx-btn" href={`${base}/produits/importer`}><Icon name="upload" size={16} /> Importer</Link>
          <Link href={`${base}/produits/nouveau`} className="nx-btn dark"><Icon name="plus" size={16} /> Ajouter un produit</Link>
        </div>
      </div>
      <section className="nx-panel">
        <div className="nx-toolbar">
          <nav className="nx-segment" aria-label="Statut">{TABS.map(([k, l]) => <Link key={k} href={`${base}/produits?${new URLSearchParams({ statut: k, ...(q && { q }) })}`} aria-current={k === tab}>{l}</Link>)}</nav>
          <SearchBox action={`${base}/produits`} q={q} placeholder="Nom ou SKU" keep={{ statut: tab }} />
        </div>
        <div className="nx-card flush">
          <div className="nx-tablewrap">
            <table className="nx-table">
              <thead>
                <tr><th scope="col">Produit</th><th scope="col" className="wide">Statut</th><th scope="col" className="wide">Catégorie</th><th scope="col" className="right">Stock</th><th scope="col" className="right">Prix</th><th scope="col" className="wide"><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const stock = p.variants.reduce((n, v) => n + v.available, 0);
                  const prices = p.variants.map((v) => v.price);
                  return (
                    <tr key={p.slug}>
                      <td>
                        <Link href={`${base}/produits/${p.slug}`} className="nx-prod">
                          {p.images[0] ? <img className="nx-thumb" src={p.images[0].src} srcSet={p.images[0].srcSet} sizes="36px" alt="" loading="lazy" /> : <span className="nx-thumb nothing"><Icon name="image" size={16} /></span>}
                          <span style={{ whiteSpace: "normal" }}><strong>{p.name}</strong><small>{p.variants.length} variante{p.variants.length > 1 ? "s" : ""}</small></span>
                        </Link>
                      </td>
                      <td className="wide"><span className={`nx-pill ${STATUS[p.status][1]}`}>{STATUS[p.status][0]}</span></td>
                      <td className="muted wide">{categories.find((c) => c.path === p.categoryPath)?.name}</td>
                      <td className="right">{p.soldOutWhenEmpty ? <span className={`nx-pill ${stock <= low ? "wait" : "ok"}`}>{stock}</span> : <span className="nx-pill ok" title="Toujours commandable, même sans stock">Sans limite</span>}</td>
                      <td className="right mono">{!prices.length ? "—" : Math.min(...prices) === Math.max(...prices) ? xaf(prices[0]!) : `${xaf(Math.min(...prices))} – ${xaf(Math.max(...prices))}`}</td>
                      <td className="wide"><Link href={`${base}/produits/${p.slug}`} className="nx-btn sm">Modifier</Link></td>
                    </tr>
                  );
                })}
                {!products.length && <tr><td colSpan={6} className="muted">{q || tab ? "Aucun produit ne correspond." : "Aucun produit. Ajoutez le premier : photos, prix et stock."}</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}
