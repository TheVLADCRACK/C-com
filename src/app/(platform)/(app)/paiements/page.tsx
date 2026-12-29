import { PaymentsTable } from "@/components/platform/console-ui";
import { Kpi } from "@/components/platform/ui";
import { ProviderBoard } from "@/components/platform/provider-board";
import { env } from "@/lib/env";
import { nf } from "@/lib/format";
import { requireArea } from "@/server/auth";
import { listPayments, providerStats } from "@/server/console";
import { getProviders } from "@/server/payments";
import { PROVIDERS } from "@/server/providers";

export const metadata = { title: "Paiements" };

export default async function Payments() {
  await requireArea("console");
  const [providers, stats, recent] = await Promise.all([getProviders(), providerStats(), listPayments(null)]);
  const tries = stats.reduce((n, s) => n + Number(s.tries), 0), paid = stats.reduce((n, s) => n + Number(s.paid), 0);
  const live = providers.filter((p) => p.enabled && p.configured && p.downUntil < Date.now());
  return (
    <>
      <div className="nx-head"><div><h1>Paiements</h1><p>Le premier prestataire en service reçoit le paiement. S'il ne répond pas, le suivant prend le relais automatiquement, sans que le client le voie.</p></div></div>
      <div className="nx-grid k4">
        <Kpi label="En service" value={`${live.length} sur ${providers.length}`} delta={live[0] ? `${live[0].label} reçoit les paiements` : "Paiement à la livraison seulement"} />
        <Kpi label="Paiements réussis" value={tries ? `${Math.round((paid / tries) * 100)} %` : "—"} delta={`${paid} sur ${tries} essais, 30 jours`} />
        <Kpi label="Encaissé en ligne" value={nf(stats.reduce((n, s) => n + Number(s.amount), 0))} unit="FCFA" delta="30 derniers jours" />
        <Kpi label="En attente" value={nf(recent.filter((p) => p.status === "PENDING").length)} delta="Relus automatiquement" />
      </div>
      <ProviderBoard hookBase={`${env().APP_URL.replace(/\/$/, "")}/api/webhooks`} providers={providers.map((p) => {
        const s = stats.find((x) => x.provider === p.id), d = PROVIDERS[p.id];
        return { id: p.id, label: p.label, enabled: p.enabled, configured: p.configured, live: p.live, webhook: p.webhook, down: p.downUntil > Date.now(), countries: p.countries, covers: d.countries, keys: [...d.keys, d.secretKey], events: d.events, lastOk: p.lastOk, lastError: p.lastError, lastErrorAt: p.lastErrorAt, tries: Number(s?.tries ?? 0), paid: Number(s?.paid ?? 0), lastHook: s?.last_hook ? new Date(s.last_hook).toISOString() : null };
      })} />
      <section className="nx-panel">
        <header><span className="nx-label">Derniers essais de paiement</span></header>
        <div className="nx-card flush"><PaymentsTable rows={recent} withStore /></div>
      </section>
    </>
  );
}
