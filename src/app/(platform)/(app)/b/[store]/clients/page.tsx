import Link from "next/link";
import { CsvButton } from "@/components/platform/export-buttons";
import { Pager } from "@/components/platform/pager";
import { SearchBox } from "@/components/platform/search-box";
import { openStore, type StoreParams } from "@/components/platform/store-ctx";
import { customers, fold, phoneKey, type Segment, SEGMENTS } from "@/lib/crm";
import { dateFr, displayPhone, todayDouala, xaf } from "@/lib/format";
import { getCustomerNotes, getOrders } from "@/server/repo";

export const metadata = { title: "Clients" };
const PER = 25;

export default async function Customers({ params, searchParams }: StoreParams & { searchParams: Promise<{ q?: string; segment?: string; page?: string }> }) {
  const { store, base } = await openStore(params, "commandes"), sp = await searchParams;
  const [orders, notes] = await Promise.all([getOrders(store.id), getCustomerNotes(store.id)]);
  const all = customers(orders, todayDouala()), q = String(sp.q ?? "").trim().slice(0, 60), digits = phoneKey(q);
  const segment = Object.hasOwn(SEGMENTS, sp.segment ?? "") ? (sp.segment as Segment) : "";
  const found = all.filter((c) => !q || fold(`${c.name} ${c.city} ${notes.get(c.key)?.tags.join(" ") ?? ""}`).includes(fold(q)) || (digits.length > 3 && c.key.includes(digits)));
  const list = found.filter((c) => !segment || c.segment === segment), pages = Math.max(1, Math.ceil(list.length / PER)), page = Math.min(pages, Math.max(1, Math.trunc(Number(sp.page)) || 1));
  const url = (s: string, n = 1) => `${base}/clients?${new URLSearchParams({ ...(s && { segment: s }), ...(q && { q }), ...(n > 1 && { page: String(n) }) })}`;
  return (
    <>
      <div className="nx-head">
        <div><h1>Clients</h1><p>{all.length} client{all.length > 1 ? "s" : ""}, reconnus par leur téléphone. « À relancer » : plus de 60 jours sans commande.</p></div>
        <div className="actions"><CsvButton file={`clients-${store.slug}`} rows={[["Client", "Téléphone", "Ville", "Segment", "Commandes", "Total payé", "Dernière commande", "Étiquettes"], ...list.map((c) => [c.name, displayPhone(c.phone), c.city, SEGMENTS[c.segment].label, c.orders.length, c.spent, c.last.slice(0, 10), notes.get(c.key)?.tags.join(", ") ?? ""])]} /></div>
      </div>
      <section className="nx-panel">
        <div className="nx-toolbar">
          <nav className="nx-segment" aria-label="Segment">{[["", "Tous"] as const, ...Object.entries(SEGMENTS).map(([k, s]) => [k, s.label] as const)].map(([k, l]) => <Link key={k} href={url(k)} aria-current={k === segment}>{l} <span className="num">{k ? found.filter((c) => c.segment === k).length : found.length}</span></Link>)}</nav>
          <SearchBox action={`${base}/clients`} q={q} placeholder="Nom, téléphone, étiquette" keep={{ segment }} />
        </div>
        <div className="nx-card flush">
          <div className="nx-tablewrap">
            <table className="nx-table">
              <thead><tr><th scope="col">Client</th><th scope="col" className="wide">Téléphone</th><th scope="col" className="wide">Ville</th><th scope="col">Segment</th><th scope="col" className="right wide">Commandes</th><th scope="col" className="right">Total payé</th><th scope="col">Dernière commande</th></tr></thead>
              <tbody>
                {list.slice((page - 1) * PER, page * PER).map((c) => (
                  <tr key={c.key}>
                    <td>{c.phone ? <Link href={`${base}/clients/${c.key}`}><strong>{c.name}</strong></Link> : c.name}{notes.get(c.key)?.tags.map((t) => <small key={t} className="nx-tag">{t}</small>)}</td>
                    <td className="num wide">{c.phone ? displayPhone(c.phone) : "—"}</td>
                    <td className="muted wide">{c.city || "—"}</td>
                    <td><span className={`nx-pill ${SEGMENTS[c.segment].tone}`}>{SEGMENTS[c.segment].label}</span></td>
                    <td className="right num wide">{c.orders.length}</td>
                    <td className="right num">{xaf(c.spent)}</td>
                    <td className="muted">{dateFr(c.last)}</td>
                  </tr>
                ))}
                {!list.length && <tr><td colSpan={7} className="muted">{q || segment ? "Aucun client ne correspond." : "Vos clients apparaissent ici dès leur première commande."}</td></tr>}
              </tbody>
            </table>
          </div>
          <Pager page={page} pages={pages} total={`${list.length} client${list.length > 1 ? "s" : ""}`} href={(n) => url(segment, n)} />
        </div>
      </section>
    </>
  );
}
