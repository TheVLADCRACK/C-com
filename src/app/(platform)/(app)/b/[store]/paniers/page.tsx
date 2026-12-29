import { CartConvert } from "@/components/platform/cart-convert";
import { openStore, type StoreParams } from "@/components/platform/store-ctx";
import { Kpi } from "@/components/platform/ui";
import { Icon } from "@/components/ui/icons";
import { displayPhone, nf, xaf } from "@/lib/format";
import { AlertButton } from "@/components/platform/stock-alerts";
import { q } from "@/lib/db";
import { storeUrl } from "@/lib/site";
import { getCarts, getStockAlerts } from "@/server/repo";
import { availability } from "@/server/stock";
import { lineList, waLink, waText } from "@/lib/wa";

export const metadata = { title: "Relances" };

const when = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Douala" });

export default async function Carts({ params }: StoreParams) {
  const { store, base } = await openStore(params, "commandes");
  const [carts, alerts, stock] = await Promise.all([getCarts(store), getStockAlerts(store.id), availability(q as never, store.id)]);
  const todo = carts.filter((c) => c.status !== "ordered");
  const recovered = [...new Map(carts.filter((c) => c.status === "ordered").map((c) => [c.orderNumber, c])).values()];
  const rate = carts.length ? Math.round((recovered.length / carts.length) * 100) : 0;
  return (
    <>
      <div className="nx-head"><div><h1>Relances</h1><p>Clients qui ont laissé un panier sans commander, et clients qui attendent le retour d'un article.</p></div></div>
      <div className="nx-grid k4">
        <Kpi label="À convertir" value={String(todo.length)} unit={todo.length > 1 ? "paniers" : "panier"} tone={todo.length ? "bad" : "ok"} delta="60 derniers jours" />
        <Kpi label="Valeur non commandée" value={nf(todo.reduce((s, c) => s + c.total, 0))} unit="FCFA" delta={`${todo.length} panier${todo.length > 1 ? "s" : ""}`} />
        <Kpi label="Paniers transformés" value={String(recovered.length)} unit={recovered.length > 1 ? "commandes" : "commande"} delta={`${rate} % des paniers commencés`} />
      </div>
      <section className="nx-panel">
        <header><span className="nx-label">Paniers abandonnés</span></header>
        <div className="nx-card flush">
          <div className="nx-tablewrap">
            <table className="nx-table">
              <thead><tr><th scope="col">Dernière saisie</th><th scope="col">Client</th><th scope="col">Ville</th><th scope="col">Articles</th><th scope="col" className="right">Total</th><th scope="col">Statut</th><th scope="col"><span className="sr-only">Contacter</span></th></tr></thead>
              <tbody>
                {carts.length === 0 && <tr><td colSpan={7} className="muted" style={{ padding: 20 }}>Aucun panier pour l'instant.</td></tr>}
                {carts.map((c) => {
                  const [prenom = "", ...rest] = c.name.split(" ");
                  const wa = waLink(c.phone, waText(store.settings.wa.cart, { prenom, nom: rest.join(" "), numero: "", articles: lineList(c.lines), total: xaf(c.total), ville: c.city, boutique: store.name }));
                  return (
                    <tr key={c.id}>
                      <td className="muted">{when(c.updatedAt)}</td>
                      <td><strong>{c.name}</strong><br /><small className="mono muted">{c.phone ? displayPhone(c.phone) : "—"}</small></td>
                      <td className="muted">{c.city || "—"}</td>
                      <td className="clip">{c.lines.map((l) => `${l.name} × ${l.quantity}`).join(", ")}</td>
                      <td className="right mono">{xaf(c.total)}</td>
                      <td>{c.status === "ordered" ? <a className="nx-pill ok" href={`${base}/commandes/${c.orderNumber}`}>Commandé {c.orderNumber}</a> : <CartConvert storeSlug={store.slug} base={base} id={c.id} name={c.name} />}</td>
                      <td>{c.status !== "ordered" && c.phone && <a className="nx-btn ghost" href={wa} target="_blank" rel="noopener noreferrer" aria-label={`Écrire à ${c.name} sur WhatsApp`}><Icon name="message" size={15} /> WhatsApp</a>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
      <section className="nx-panel" id="retours">
        <header><span className="nx-label">Attendent un retour en stock</span></header>
        <div className="nx-card flush"><div className="nx-tablewrap"><table className="nx-table">
          <thead><tr><th scope="col">Article</th><th scope="col">Client</th><th scope="col">Demande</th><th scope="col">État</th><th scope="col"><span className="sr-only">Prévenir</span></th></tr></thead>
          <tbody>
            {alerts.length === 0 && <tr><td colSpan={5} className="muted" style={{ padding: 20 }}>Personne pour l'instant. Le bouton « Me prévenir » apparaît sur chaque article épuisé.</td></tr>}
            {alerts.map((a) => { const back = (stock.get(a.sku) ?? 0) > 0, name = a.title === "Standard" ? a.name : `${a.name} · ${a.title}`; return (
              <tr key={a.id}><td><strong>{name}</strong></td><td className="mono">{displayPhone(a.phone)}</td><td className="muted">{when(a.created_at.toISOString())}</td>
                <td><span className={`nx-pill ${a.contacted_at ? "ok" : back ? "wait" : "off"}`}>{a.contacted_at ? "Prévenu" : back ? "De retour, à prévenir" : "Encore épuisé"}</span></td>
                <td>{back && !a.contacted_at && <AlertButton storeSlug={store.slug} id={a.id} label={`Prévenir ${displayPhone(a.phone)}`} href={waLink(a.phone, `Bonjour, ${name} est de retour chez ${store.name}. Commandez ici : ${storeUrl(store.slug, `/produits/${a.slug}`)}`)} />}</td></tr>
            ); })}
          </tbody>
        </table></div></div>
      </section>
    </>
  );
}
