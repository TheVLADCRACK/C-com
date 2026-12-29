import Link from "next/link";
import { ActionForm } from "@/components/platform/action-form";
import { loadStore, type StoreParams } from "@/components/platform/store-ctx";
import { COUNTRY, isFcfa } from "@/lib/countries";
import { saveCountries } from "@/server/actions/boutique";
import { saveCity } from "@/server/actions/settings";
import { Remittances } from "@/components/platform/remittances";
import { Icon } from "@/components/ui/icons";
import { remittances } from "@/lib/finance";
import { etaText, xaf } from "@/lib/format";

export const metadata = { title: "Livraison" };

export default async function Delivery({ params, searchParams }: StoreParams & { searchParams: Promise<{ ville?: string }> }) {
  const { store, base, orders, cities } = await loadStore(params, "reglages");
  const sel = (await searchParams).ville;
  const city = sel === "nouvelle" ? null : cities.find((c) => c.id === sel) ?? cities[0] ?? null;
  const served = store.settings.countries, home = served[0]!, many = served.length > 1;
  const due = remittances(orders).map((r) => ({ courier: r.courier, count: r.orders.length, collected: r.collected, fees: r.fees, due: r.due, numbers: r.orders.map((o) => o.number) }));
  return (
    <>
      <div className="nx-head">
        <div><h1>Livraison</h1><p>Argent à recevoir des livreurs, villes, quartiers et frais affichés au client. Les partenaires se gèrent dans Paramètres.</p></div>
        <div className="actions"><Link href={`${base}/livraison?ville=nouvelle#ville`} className="nx-btn dark"><Icon name="plus" size={16} /> Ajouter une ville</Link></div>
      </div>
      <section className="nx-panel">
        <header><span className="nx-label">À recevoir des livreurs</span>{due.length > 0 && <span className="nx-pill wait">{xaf(due.reduce((s, r) => s + r.due, 0))}</span>}</header>
        <div className="nx-card flush"><Remittances storeSlug={store.slug} rows={due} /></div>
      </section>
      <section className="nx-panel" id="pays">
        <details className="nx-card" open={many}>
          <summary><strong>Pays livrés</strong> <span className="muted">{served.map((c) => COUNTRY[c]!.name).join(", ")}</span></summary>
          <ActionForm action={saveCountries.bind(null, store.slug)}>
            <label className="nx-field" style={{ maxWidth: 320, paddingTop: 14 }}><span>Pays principal</span><select className="nx-select" name="first" defaultValue={home}>{Object.entries(COUNTRY).map(([k, c]) => <option key={k} value={k}>{c.name}</option>)}</select></label>
            <fieldset className="nx-field"><legend>Vous livrez aussi</legend><div className="nx-picks">{Object.entries(COUNTRY).map(([k, c]) => <label key={k} className="nx-check"><input type="checkbox" name="country" value={k} defaultChecked={served.includes(k)} /> {c.name} <small className="muted">{isFcfa(c.cur) ? "FCFA" : c.cur}</small></label>)}</div></fieldset>
            <small className="muted">Le client voit les prix dans sa monnaie, au cours du jour, figé à la commande. Vos frais et votre comptabilité restent en FCFA. Hors zone FCFA, le paiement se fait à la livraison.</small>
          </ActionForm>
        </details>
      </section>
      <div className="nx-grid form">
        <section className="nx-panel">
          <header><span className="nx-label">Villes desservies</span></header>
          <div className="nx-card flush">
            <div className="nx-tablewrap">
              <table className="nx-table">
                <thead><tr><th scope="col">Ville</th><th scope="col" className="right">Frais</th><th scope="col">Délai</th><th scope="col" className="right">Quartiers</th><th scope="col">Statut</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {cities.map((c) => (
                    <tr key={c.id}>
                      <td><strong>{c.name}</strong>{many && <><br /><small className="muted">{COUNTRY[c.country]!.name}{!served.includes(c.country) && " (pays décoché)"}</small></>}</td>
                      <td className="right mono">{c.fee ? xaf(c.fee) : "Offerte"}</td>
                      <td className="muted">{etaText(c.etaMin, c.etaMax)}</td>
                      <td className="right mono">{c.neighborhoods.length || "—"}</td>
                      <td>{c.active ? <span className="nx-pill ok">Active</span> : <span className="nx-pill off">Désactivée</span>}</td>
                      <td><Link href={`${base}/livraison?ville=${c.id}#ville`} className="nx-btn sm">Modifier</Link></td>
                    </tr>
                  ))}
                  {cities.length === 0 && <tr><td colSpan={6} className="nx-empty">Aucune ville : ajoutez-en une pour pouvoir recevoir des commandes.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </section>
        <section className="nx-panel" id="ville">
          <header><span className="nx-label">{city ? `Modifier : ${city.name}` : "Nouvelle ville"}</span></header>
          <div className="nx-card">
            <ActionForm key={city?.id ?? "nouvelle"} action={saveCity.bind(null, store.slug)}>
              {many || (city && city.country !== home) ? <label className="nx-field"><span>Pays</span><select className="nx-select" name="country" defaultValue={city?.country ?? home}>{[...new Set([...served, city?.country ?? home])].map((c) => <option key={c} value={c}>{COUNTRY[c]!.name}</option>)}</select></label> : <input type="hidden" name="country" value={home} />}
              <input type="hidden" name="id" value={city?.id ?? ""} />
              <label className="nx-field"><span>Ville</span><input className="nx-input" name="name" defaultValue={city?.name ?? ""} required maxLength={60} /></label>
              <label className="nx-field"><span>Frais facturés au client (FCFA)</span><input className="nx-input mono" name="fee" inputMode="numeric" defaultValue={city?.fee ?? 0} /><small>0 = livraison offerte.</small></label>
              <div className="nx-grid half">
                <label className="nx-field"><span>Délai min. (minutes)</span><input className="nx-input mono" name="etaMin" inputMode="numeric" defaultValue={city?.etaMin ?? 60} /></label>
                <label className="nx-field"><span>Délai max. (minutes)</span><input className="nx-input mono" name="etaMax" inputMode="numeric" defaultValue={city?.etaMax ?? 90} /></label>
              </div>
              <label className="nx-check"><input type="checkbox" name="active" defaultChecked={city?.active ?? true} /> Ville proposée aux clients</label>
              <label className="nx-field"><span>Quartiers (un par ligne)</span><textarea className="nx-textarea" name="neighborhoods" defaultValue={city?.neighborhoods.join("\n") ?? ""} /><small>Proposés pendant la saisie ; le client peut aussi écrire un autre quartier.</small></label>
            </ActionForm>
          </div>
        </section>
      </div>
    </>
  );
}
