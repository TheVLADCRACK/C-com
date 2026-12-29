import Link from "next/link";
import { PromotionActions, PromotionForm } from "@/components/platform/promotion-form";
import { openStore, type StoreParams } from "@/components/platform/store-ctx";
import { fcfa } from "@/components/platform/ui";
import { dateTimeFr, todayDouala } from "@/lib/format";
import { promoLabel, promoState } from "@/lib/promo";
import { getCatalog, getPromotions } from "@/server/repo";

export const metadata = { title: "Promotions" };

const STATE = { live: ["ok", "En cours"], planned: ["info", "Programmée"], ended: ["off", "Terminée"], paused: ["off", "En pause"], full: ["off", "Épuisée"] } as const;

export default async function Promotions({ params, searchParams }: StoreParams & { searchParams: Promise<{ modifier?: string }> }) {
  const { store, base } = await openStore(params, "catalogue");
  const [list, { categories, products }] = await Promise.all([getPromotions(store.id), getCatalog(store.id)]);
  const id = (await searchParams).modifier, current = list.find((p) => p.id === id), now = Date.now();
  const name = new Map(categories.map((c) => [c.path, c.name]));
  return (
    <>
      <div className="nx-head"><div><h1>Promotions</h1><p>Remises, packs, prix dégressifs et cadeaux, avec ou sans code. Deux promotions ne se cumulent jamais : le client reçoit la meilleure.</p></div></div>
      {list.length > 0 && <section className="nx-panel">
        <header><span className="nx-label">Vos promotions</span></header>
        <div className="nx-card flush"><div className="nx-tablewrap"><table className="nx-table">
          <thead><tr><th scope="col">Promotion</th><th scope="col">État</th><th scope="col">Période</th><th scope="col" className="right">Commandes</th><th scope="col" className="right">Remises</th><th scope="col" className="right">Ventes</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{list.map((p) => {
            const s = promoState(p, now), [tone, label] = STATE[s];
            return (
              <tr key={p.id}>
                <td><Link href={`${base}/promotions?modifier=${p.id}`}><strong>{p.name}</strong></Link><br /><small className="muted">{promoLabel(p)} · {p.code ? `code ${p.code}` : "automatique"}{p.category && ` · ${name.get(p.category) ?? p.category}`}{p.minSubtotal > 0 && p.kind !== "gift" && ` · dès ${fcfa(p.minSubtotal)}`}</small></td>
                <td><span className={`nx-pill ${tone}`}>{label}</span></td>
                <td className="muted">{dateTimeFr(p.startsAt)}<br />{p.endsAt ? dateTimeFr(p.endsAt) : "sans fin"}</td>
                <td className="right mono">{p.used}{p.maxUses !== null && ` / ${p.maxUses}`}</td>
                <td className="right mono">{fcfa(p.given)}</td>
                <td className="right mono">{fcfa(p.sales)}</td>
                <td><PromotionActions storeSlug={store.slug} id={p.id} name={p.name} active={p.active} ended={s === "ended"} /></td>
              </tr>
            );
          })}</tbody>
        </table></div></div>
      </section>}
      <section className="nx-panel">
        <header><span className="nx-label">{current ? `Modifier « ${current.name} »` : "Nouvelle promotion"}</span>{current && <Link className="nx-btn sm" href={`${base}/promotions`}>Nouvelle promotion</Link>}</header>
        <PromotionForm key={current?.id ?? "new"} storeSlug={store.slug} today={todayDouala()} initial={current} categories={categories.map(({ path, name }) => ({ path, name }))}
          products={products.filter((p) => p.status === "active" && p.variants.length).map((p) => ({ slug: p.slug, name: p.name, price: Math.min(...p.variants.map((v) => v.price)), variants: p.variants.map((v) => ({ sku: v.sku, label: p.variants.length > 1 ? `${p.name} · ${v.title}` : p.name })) }))} />
      </section>
    </>
  );
}
