import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import { dateTimeFr, xaf } from "@/lib/format";
import { COUNTRIES, PAY_LABEL, type PayMethod } from "@/lib/payment";
import type { Check, PaymentRow } from "@/server/console";

export const StorePill = ({ status }: { status: string }) => <span className={`nx-pill ${status === "active" ? "ok" : "off"}`}>{status === "active" ? "En ligne" : "Brouillon"}</span>;

export function HealthBanner({ checks }: { checks: Check[] }) {
  const bad = checks.filter((c) => !c.ok), warn = checks.filter((c) => c.ok && c.warn), list = bad.length ? bad : warn;
  return (
    <section className="nx-status" data-state={bad.length ? "bad" : warn.length ? "warn" : "ok"} role="status">
      <Icon name={list.length ? "alert" : "check"} size={24} />
      <div><b>{bad.length ? `En panne : ${bad.map((c) => c.label.toLowerCase()).join(", ")}` : warn.length ? "En service, à surveiller" : "Tout fonctionne"}</b><span>{list.length ? list.map((c) => `${c.label} : ${c.detail}`).join(" · ") : checks.map((c) => c.label).join(", ")}</span></div>
      <Link href="/surveillance" className="nx-btn sm">Surveillance</Link>
    </section>
  );
}

const STATUS: Record<string, [string, string]> = { PENDING: ["En attente", "wait"], PROCESSING: ["En attente", "wait"], COMPLETED: ["Payé", "ok"], FAILED: ["Non abouti", "bad"], CANCELLED: ["Annulé", "off"] };
const NAMES: Record<string, string> = { sebpay: "SebPay", saspay: "SasPay", geniuspay: "GeniusPay" };

export function PaymentsTable({ rows, withStore = false }: { rows: PaymentRow[]; withStore?: boolean }) {
  if (!rows.length) return <div className="nx-empty"><strong>Aucun paiement en ligne.</strong><p>Chaque essai s'affiche ici, avec le prestataire qui l'a traité.</p></div>;
  return (
    <table className="nx-table">
      <thead><tr><th scope="col">Commande</th>{withStore && <th scope="col">Boutique</th>}<th scope="col">Prestataire</th><th scope="col">Moyen</th><th scope="col">État</th><th scope="col">Date</th><th scope="col" className="right">Montant</th></tr></thead>
      <tbody>
        {rows.map((p) => {
          const [label, tone] = STATUS[p.status] ?? [p.status, "off"];
          return (
            <tr key={p.id}>
              <td><Link href={`/b/${p.slug}/commandes/${p.number}`} className="mono">{p.number}</Link></td>
              {withStore && <td>{p.store}</td>}
              <td>{NAMES[p.provider] ?? "Ancien prestataire"}</td>
              <td className="muted">{PAY_LABEL[p.method as PayMethod] ?? p.method} · {COUNTRIES[p.country] ?? p.country}</td>
              <td><span className={`nx-pill ${tone}`} title={p.error ?? undefined}>{label}</span></td>
              <td className="muted">{dateTimeFr(new Date(p.created_at).toISOString())}</td>
              <td className="right num">{xaf(p.amount)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
