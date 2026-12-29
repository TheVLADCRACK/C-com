import Link from "next/link";
import { ActionForm } from "@/components/platform/action-form";
import { SlugFields } from "@/components/platform/slug-fields";
import { openStore, type StoreParams } from "@/components/platform/store-ctx";
import { Icon } from "@/components/ui/icons";
import { storeHost } from "@/lib/site";
import { createPage } from "@/server/actions/site";
import { isTemplate, TEMPLATES } from "@/lib/templates";
import { getPages } from "@/server/repo";

export const metadata = { title: "Pages" };

export default async function Pages({ params }: StoreParams) {
  const { store, base } = await openStore(params, "site"), all = await getPages(store.id), pages = all.filter((p) => !isTemplate(p.slug));
  return (
    <>
      <div className="nx-head"><div><h1>Pages</h1><p>Accueil, présentation, informations et pages légales du site.</p></div></div>
      <div className="nx-grid form">
        <section className="nx-panel">
          <header><span className="nx-label">Pages du site</span></header>
          <div className="nx-card flush">
            <table className="nx-table">
              <thead><tr><th scope="col">Titre</th><th scope="col">Adresse</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                <tr><td><Link href={`${base}/editeur`}><strong>Accueil</strong></Link></td><td className="mono muted">/</td><td className="right"><Link className="nx-btn sm" href={`${base}/editeur`}><Icon name="layout" size={14} /> Composer</Link></td></tr>
                {pages.map((p) => {
                  const built = p.sections.length > 0, href = built ? `${base}/editeur?page=${p.slug}` : `${base}/pages/${p.slug}`;
                  return (
                    <tr key={p.slug}>
                      <td><Link href={href}><strong>{p.title}</strong></Link></td>
                      <td className="mono muted">/{p.slug}</td>
                      <td className="right"><span style={{ display: "inline-flex", gap: 6 }}>{built && <Link className="nx-btn sm" href={`${base}/editeur?page=${p.slug}`}><Icon name="layout" size={14} /> Composer</Link>}<Link className="nx-btn sm" href={`${base}/pages/${p.slug}`}><Icon name={built ? "settings" : "edit"} size={14} /> {built ? "Réglages" : "Écrire"}</Link></span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
        <div className="nx-grid" style={{ alignContent: "start" }}>
        <section className="nx-panel">
          <header><span className="nx-label">Nouvelle page</span></header>
          <div className="nx-card"><ActionForm action={createPage.bind(null, store.slug)} submit="Créer et composer"><SlugFields label="Titre" name="title" before={`${storeHost(store.slug)}/`} after="" max={60} glue="-" /></ActionForm></div>
        </section>
        <section className="nx-panel">
          <header><span className="nx-label">Pages de vente</span></header>
          <div className="nx-card flush">
            <table className="nx-table">
              <tbody>
                {Object.entries(TEMPLATES).map(([k, t]) => <tr key={k}><td><Link href={`${base}/editeur?page=${k}`}><strong>{t.label}</strong></Link></td><td className="right"><span className="muted">{all.some((p) => p.slug === k) ? "Composée" : "D'origine"}</span></td></tr>)}
              </tbody>
            </table>
          </div>
        </section>
        </div>
      </div>
    </>
  );
}
