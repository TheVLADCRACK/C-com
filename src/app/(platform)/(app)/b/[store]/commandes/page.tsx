import Link from "next/link";
import { Pager } from "@/components/platform/pager";
import { SearchBox } from "@/components/platform/search-box";
import { openStore, type StoreParams } from "@/components/platform/store-ctx";
import { OrdersTable } from "@/components/platform/ui";
import { Icon } from "@/components/ui/icons";
import { fold, phoneKey } from "@/lib/crm";
import { getOrders } from "@/server/repo";
import type { Order } from "@/lib/types";

export const metadata = { title: "Commandes" };

const TABS: { key: string; label: string; match: (o: Order) => boolean }[] = [
  { key: "toutes", label: "Toutes", match: () => true },
  { key: "a-confirmer", label: "À confirmer", match: (o) => o.status === "pending" },
  { key: "en-cours", label: "En cours", match: (o) => ["confirmed", "processing", "packed"].includes(o.status) },
  { key: "terminees", label: "Terminées", match: (o) => o.status === "completed" },
  { key: "annulees", label: "Annulées", match: (o) => o.status === "cancelled" || o.status === "returned" },
  { key: "archivees", label: "Archivées", match: (o) => !!o.archived },
];
// Une commande archivée n'apparaît que dans « Toutes » (en grisé) et « Archivées ».
const inTab = (t: (typeof TABS)[number], o: Order) => (o.archived ? t.key === "toutes" || t.key === "archivees" : t.match(o));

export default async function Orders({ params, searchParams }: StoreParams & { searchParams: Promise<{ statut?: string; page?: string; q?: string }> }) {
  const { store, base } = await openStore(params, "commandes");
  const sp = await searchParams, q = String(sp.q ?? "").trim().slice(0, 60), digits = phoneKey(q);
  const orders = (await getOrders(store.id)).filter((o) => !q || fold(`${o.number} ${o.customer.firstName} ${o.customer.lastName}`).includes(fold(q)) || (digits.length > 3 && phoneKey(o.customer.phone).includes(digits)));
  const tab = TABS.find((t) => t.key === sp.statut) ?? TABS[0]!;
  const list = orders.filter((o) => inTab(tab, o));
  const per = 20, pages = Math.max(1, Math.ceil(list.length / per));
  const page = Math.min(pages, Math.max(1, Math.trunc(Number(sp.page)) || 1));
  const url = (statut: string, n = 1) => `${base}/commandes?${new URLSearchParams({ statut, ...(q && { q }), ...(n > 1 && { page: String(n) }) })}`;
  return (
    <>
      <div className="nx-head">
        <div><h1>Commandes</h1><p>Confirmez par téléphone, préparez, expédiez.</p></div>
        <div className="actions">
          <Link className="nx-btn dark" href={`${base}/commandes/nouvelle`}><Icon name="plus" size={16} /> Saisir une commande</Link>
        </div>
      </div>
      <section className="nx-panel">
        <div className="nx-toolbar">
          <nav className="nx-segment" aria-label="Statut">
            {TABS.map((t) => (
              <Link key={t.key} href={url(t.key)} aria-current={t.key === tab.key}>
                {t.label} <span className="mono">{orders.filter((o) => inTab(t, o)).length}</span>
              </Link>
            ))}
          </nav>
          <SearchBox action={`${base}/commandes`} q={q} placeholder="N°, client, téléphone" keep={{ statut: tab.key }} />
        </div>
        <div className="nx-card flush">
          <OrdersTable orders={list.slice((page - 1) * per, page * per)} base={base} />
          <Pager page={page} pages={pages} total={`${list.length} commande${list.length > 1 ? "s" : ""}`} href={(n) => url(tab.key, n)} />
        </div>
      </section>
    </>
  );
}
