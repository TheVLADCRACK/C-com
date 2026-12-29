import Link from "next/link";
import { StorePill } from "@/components/platform/console-ui";
import { Icon } from "@/components/ui/icons";
import { can, entry } from "@/lib/access";
import { nf } from "@/lib/format";
import { storeHost, storeUrl } from "@/lib/site";
import { requireStaff } from "@/server/auth";
import { storeActivity } from "@/server/console";

export const metadata = { title: "Boutiques" };

export default async function Stores() {
  const me = await requireStaff(), tech = can(me, "console");
  const stores = await storeActivity(me.owner ? null : me.storeIds);
  return (
    <>
      <div className="nx-head">
        <div><h1>Boutiques</h1><p>Chaque boutique a son site, son catalogue, ses clients et sa comptabilité.</p></div>
        {tech && <div className="actions"><Link href="/boutiques/nouvelle" className="nx-btn dark"><Icon name="plus" size={16} /> Créer une boutique</Link></div>}
      </div>
      <div className="nx-stores">
        {stores.map((s) => (
          <article key={s.id} className="nx-storecard">
            <div className="top">
              <img src={s.logo} alt="" />
              <div style={{ minWidth: 0, flex: 1 }}><strong style={{ fontSize: 16 }}>{s.name}</strong><div className="url">{storeHost(s)}</div></div>
              <StorePill status={s.status} />
            </div>
            <div className="stats">
              <div><b>{nf(s.products)}</b><span>produits en ligne</span></div>
              <div><b>{nf(s.orders30)}</b><span>commandes, 30 j</span></div>
              <div><b>{nf(s.visitors)}</b><span>visiteurs, 24 h</span></div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <Link href={`/b/${s.slug}${entry(me, s.id) ?? ""}`} className="nx-btn dark sm">Gérer</Link>
              {can(me, "site", s.id) && <Link href={`/b/${s.slug}/editeur`} className="nx-btn sm"><Icon name="layout" size={14} /> Éditer le site</Link>}
              <a href={s.status === "active" ? storeUrl(s) : `/s/${s.slug}`} target="_blank" rel="noopener" className="nx-btn sm icon" style={{ marginLeft: "auto" }} aria-label={`Voir le site ${s.name}`}><Icon name="external" size={14} /></a>
            </div>
          </article>
        ))}
        {!stores.length && <div className="nx-empty"><strong>Aucune boutique.</strong></div>}
      </div>
    </>
  );
}
