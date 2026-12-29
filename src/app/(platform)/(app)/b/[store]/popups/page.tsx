import Link from "next/link";
import { CsvButton } from "@/components/platform/export-buttons";
import { PopupActions, PopupForm } from "@/components/platform/popup-form";
import { openStore, type StoreParams } from "@/components/platform/store-ctx";
import { dateFr, displayPhone, todayDouala } from "@/lib/format";
import { needsPromo, POPUPS } from "@/lib/popup";
import { promoLabel, promoState } from "@/lib/promo";
import { getPopups, getPromotions, getSubscribers } from "@/server/repo";

export const metadata = { title: "Fenêtres" };
const PAGE = { toutes: "Toutes les pages", accueil: "Accueil", shop: "Liste des produits", produit: "Fiches produit" } as const;

export default async function Popups({ params, searchParams }: StoreParams & { searchParams: Promise<{ modifier?: string }> }) {
  const { store, base } = await openStore(params, "site");
  const [list, promos, people] = await Promise.all([getPopups(store.id), getPromotions(store.id), getSubscribers(store.id)]);
  const id = (await searchParams).modifier, current = list.find((p) => p.id === id), now = Date.now();
  const live = new Set(promos.filter((p) => promoState(p, now) === "live").map((p) => p.id));
  const usable = promos.filter((p) => !["ended", "full"].includes(promoState(p, now)) || p.id === current?.promotionId);
  return (
    <>
      <div className="nx-head"><div><h1>Fenêtres</h1><p>Une seule fenêtre par visite, jamais pendant une commande. Un visiteur ne revoit pas la même avant 7 jours.</p></div></div>
      {list.length > 0 && <section className="nx-panel">
        <header><span className="nx-label">Vos fenêtres</span></header>
        <div className="nx-card flush"><div className="nx-tablewrap"><table className="nx-table">
          <thead><tr><th scope="col">Fenêtre</th><th scope="col">État</th><th scope="col">Où et quand</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{list.map((p) => { const wait = p.active && needsPromo(p.kind) && !live.has(p.promotionId ?? ""); return (
            <tr key={p.id}>
              <td><Link href={`${base}/popups?modifier=${p.id}#fenetre`}><strong>{p.name}</strong></Link><br /><small className="muted">{POPUPS[p.kind].label} · {p.title}</small></td>
              <td><span className={`nx-pill ${wait ? "wait" : p.active ? "ok" : "off"}`}>{wait ? "Promotion non en cours" : p.active ? "Active" : "Désactivée"}</span></td>
              <td className="muted">{PAGE[p.page]}<br />après {p.delay} s</td>
              <td><PopupActions storeSlug={store.slug} id={p.id} name={p.name} active={p.active} /></td>
            </tr>
          ); })}</tbody>
        </table></div></div>
      </section>}
      <section className="nx-panel" id="fenetre">
        <header><span className="nx-label">{current ? `Modifier « ${current.name} »` : "Nouvelle fenêtre"}</span>{current && <Link className="nx-btn sm" href={`${base}/popups`}>Nouvelle fenêtre</Link>}</header>
        <PopupForm key={current?.id ?? "new"} storeSlug={store.slug} initial={current} promos={usable.map((p) => ({ id: p.id, name: p.name, code: p.code, ends: !!p.endsAt, label: promoLabel(p) }))} />
      </section>
      <section className="nx-panel">
        <header><span className="nx-label">Contacts recueillis</span>{people.length > 0 && <CsvButton file={`contacts-${store.slug}-${todayDouala()}`} rows={[["Prénom", "WhatsApp", "Email", "Origine", "Date"], ...people.map((p) => [p.name, p.phone ? displayPhone(p.phone).slice(1) : "", p.email ?? "", p.source, dateFr(p.created_at.toISOString())])]} />}</header>
        <div className="nx-card flush"><div className="nx-tablewrap"><table className="nx-table">
          <thead><tr><th scope="col">Contact</th><th scope="col">Origine</th><th scope="col">Date</th></tr></thead>
          <tbody>
            {people.slice(0, 50).map((p) => <tr key={p.id}><td>{p.name && <><strong>{p.name}</strong><br /></>}<span className="mono">{p.phone ? displayPhone(p.phone) : p.email}</span></td><td className="muted">{p.source || "Formulaire du site"}</td><td className="muted">{dateFr(p.created_at.toISOString())}</td></tr>)}
            {!people.length && <tr><td colSpan={3} className="muted">Aucun contact pour l'instant. Le modèle « Email ou WhatsApp » les recueille ici.</td></tr>}
            {people.length > 50 && <tr><td colSpan={3} className="muted">Les 50 derniers sur {people.length}. L'export contient toute la liste.</td></tr>}
          </tbody>
        </table></div></div>
      </section>
    </>
  );
}
