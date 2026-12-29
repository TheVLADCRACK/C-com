import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/platform/action-form";
import { openStore } from "@/components/platform/store-ctx";
import { Kpi, OrdersTable } from "@/components/platform/ui";
import { Icon } from "@/components/ui/icons";
import { customers, phoneKey, SEGMENTS } from "@/lib/crm";
import { dateFr, dateTimeFr, displayPhone, nf, todayDouala } from "@/lib/format";
import { waLink } from "@/lib/wa";
import { saveCustomer } from "@/server/actions/manage";
import { getCustomerNotes, getMessages, getOrders } from "@/server/repo";

export const metadata = { title: "Fiche client" };

export default async function CustomerPage({ params }: { params: Promise<{ store: string; phone: string }> }) {
  const { store, base } = await openStore(params, "commandes"), { phone } = await params;
  const [orders, notes, messages] = await Promise.all([getOrders(store.id), getCustomerNotes(store.id), getMessages(store)]);
  const c = customers(orders, todayDouala()).find((x) => x.key === phone && x.phone);
  if (!c) notFound();
  const note = notes.get(c.key), sent = messages.filter((m) => phoneKey(m.phone) === c.key), seg = SEGMENTS[c.segment];
  return (
    <>
      <div className="nx-head">
        <Link href={`${base}/clients`} className="nx-btn icon" aria-label="Retour aux clients"><Icon name="arrowLeft" size={16} /></Link>
        <div><h1>{c.name}</h1><p>{displayPhone(c.phone)}{c.city && `, ${c.city}`}</p></div>
        <div className="actions">
          <a className="nx-btn" href={waLink(c.phone, `Bonjour ${c.orders[0]!.customer.firstName}, ici ${store.name}. `)} target="_blank" rel="noopener noreferrer"><Icon name="message" size={16} /> WhatsApp</a>
          <a className="nx-btn" href={`tel:${c.phone}`}><Icon name="phone" size={16} /> Appeler</a>
        </div>
      </div>
      <div className="nx-pills"><span className={`nx-pill ${seg.tone}`}>{seg.label}</span></div>
      <div className="nx-grid k4">
        <Kpi label="Total payé" value={nf(c.spent)} unit="FCFA" delta={`${c.paid} commande${c.paid > 1 ? "s" : ""} payée${c.paid > 1 ? "s" : ""}`} />
        <Kpi label="Commandes" value={nf(c.orders.length)} delta={`${c.orders.filter((o) => o.status === "cancelled" || o.status === "returned").length} annulée ou retournée`} />
        <Kpi label="Panier moyen" value={c.paid ? nf(Math.round(c.spent / c.paid)) : "—"} unit={c.paid ? "FCFA" : undefined} delta="Commandes payées" />
        <Kpi label="Client depuis" value={dateFr(c.orders.at(-1)!.placedAt)} delta={`Dernière commande le ${dateFr(c.last)}`} />
      </div>
      <div className="nx-grid form">
        <div className="nx-grid" style={{ alignContent: "start" }}>
          <section className="nx-panel"><header><span className="nx-label">Commandes</span></header><div className="nx-card flush"><OrdersTable orders={c.orders} base={base} compact /></div></section>
          {sent.length > 0 && <section className="nx-panel"><header><span className="nx-label">Messages reçus</span></header><div className="nx-card"><ol className="nx-timeline">{sent.map((m) => <li key={m.id}><div><Link href={`${base}/messages/${m.id}`}>{m.message.slice(0, 160)}</Link><small>{dateTimeFr(m.createdAt)}</small></div></li>)}</ol></div></section>}
        </div>
        <section className="nx-panel" style={{ alignSelf: "start" }}>
          <header><span className="nx-label">Suivi interne</span></header>
          <div className="nx-card">
            <ActionForm action={saveCustomer.bind(null, store.slug, c.key)}>
              <label className="nx-field"><span>Étiquettes</span><input className="nx-input" name="tags" defaultValue={note?.tags.join(", ")} maxLength={200} /><small>Séparées par des virgules. Exemple : revendeur, WhatsApp.</small></label>
              <label className="nx-field"><span>Note</span><textarea className="nx-textarea" name="note" defaultValue={note?.note} maxLength={2000} /><small>Visible par l'équipe seulement.</small></label>
            </ActionForm>
          </div>
        </section>
      </div>
    </>
  );
}
