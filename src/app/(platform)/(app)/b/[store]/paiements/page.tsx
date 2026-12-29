import Link from "next/link";
import { PaymentsTable } from "@/components/platform/console-ui";
import { openStore, type StoreParams } from "@/components/platform/store-ctx";
import { can } from "@/lib/access";
import { COUNTRIES } from "@/lib/payment";
import { listPayments } from "@/server/console";
import { payCountries } from "@/server/payments";

export const metadata = { title: "Paiements" };

export default async function Payments({ params }: StoreParams) {
  const { store, staff } = await openStore(params, "compta");
  const [countries, rows] = await Promise.all([payCountries(), listPayments(store.id, 100)]);
  return (
    <>
      <div className="nx-head">
        <div><h1>Paiements</h1><p>Moyens proposés aux clients et paiements en ligne reçus.</p></div>
        {can(staff, "console") && <div className="actions"><Link className="nx-btn" href="/paiements">Prestataires</Link></div>}
      </div>
      <div className="nx-grid half">
        <section className="nx-panel">
          <header><span className="nx-label">À la livraison</span><span className="nx-pill ok">Actif</span></header>
          <div className="nx-card"><p style={{ color: "var(--nx-muted)" }}>Le client paie en espèces au livreur. Les reversements des livreurs se suivent dans les commandes.</p></div>
        </section>
        <section className="nx-panel">
          <header><span className="nx-label">Mobile Money et carte</span><span className={`nx-pill ${countries.length ? "ok" : "off"}`}>{countries.length ? "Actif" : "Pas encore disponible"}</span></header>
          <div className="nx-card"><p style={{ color: "var(--nx-muted)" }}>{countries.length ? `Proposé au ${countries.map((c) => COUNTRIES[c] ?? c).join(", ")}. Le client paie sur la page sécurisée du prestataire.` : "Le paiement en ligne s'affiche aux clients dès qu'un prestataire est configuré dans la console."}</p></div>
        </section>
      </div>
      <section className="nx-panel"><header><span className="nx-label">Paiements en ligne</span></header><div className="nx-card flush"><PaymentsTable rows={rows} /></div></section>
    </>
  );
}
