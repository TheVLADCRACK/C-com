"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/ui/icons";
import { type Hit, search } from "@/server/actions/search";

export type Place = { label: string; href: string; group: string };
const ICON: Record<Hit["kind"], IconName> = { commande: "orders", client: "user", produit: "box" };

/** ⌘K : aller à un écran, ou trouver une commande, un client, un produit. */
export function CommandMenu({ places }: { places: Place[] }) {
  const dialog = useRef<HTMLDialogElement>(null), router = useRouter(), path = usePathname();
  const [text, setText] = useState(""), [hits, setHits] = useState<Hit[]>([]), [at, setAt] = useState(0), [busy, setBusy] = useState(false);
  const slug = path.match(/^\/b\/([^/]+)/)?.[1] ?? null;
  const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const found = places.filter((p) => fold(`${p.label} ${p.group}`).includes(fold(text))).slice(0, text ? 6 : 10);
  const rows = [...hits.map((h) => ({ href: h.href, label: h.title, small: h.detail, icon: ICON[h.kind] })), ...found.map((p) => ({ href: p.href, label: p.label, small: p.group, icon: "arrowRight" as IconName }))];

  useEffect(() => {
    const open = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); dialog.current?.showModal(); } };
    window.addEventListener("keydown", open);
    return () => window.removeEventListener("keydown", open);
  }, []);
  useEffect(() => { dialog.current?.close(); }, [path]);
  useEffect(() => {
    setAt(0);
    setBusy(text.trim().length > 1);
    if (text.trim().length < 2) { setHits([]); return; }
    let on = true;
    const t = setTimeout(() => { void search(text, slug).then((r) => { if (on) setHits(r); }).catch(() => { if (on) setHits([]); }).finally(() => { if (on) setBusy(false); }); }, 250);
    return () => { on = false; clearTimeout(t); };
  }, [text, slug]);

  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((i) => (i + (e.key === "ArrowDown" ? 1 : rows.length - 1)) % Math.max(1, rows.length)); }
    if (e.key === "Enter" && rows[at]) { dialog.current?.close(); router.push(rows[at].href); }
  };
  return (
    <>
      <button type="button" className="nx-search" onClick={() => dialog.current?.showModal()} aria-label="Rechercher">
        <Icon name="search" size={16} /><span style={{ flex: 1, textAlign: "left" }}>Rechercher</span><span className="nx-kbd">⌘ K</span>
      </button>
      <dialog ref={dialog} className="nx-cmd" aria-label="Rechercher" onClose={() => setText("")} onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}>
        <div className="field"><Icon name="search" size={18} /><input autoFocus value={text} onChange={(e) => setText(e.target.value)} onKeyDown={key} placeholder="Commande, client, téléphone, produit ou écran" aria-label="Rechercher" role="combobox" aria-expanded="true" aria-controls="nx-cmd-list" aria-activedescendant={rows[at] ? `nx-cmd-${at}` : undefined} /></div>
        <ul id="nx-cmd-list" role="listbox">
          {rows.map((r, i) => (
            <li key={r.href + r.label} id={`nx-cmd-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)}>
              <Link href={r.href} onClick={() => dialog.current?.close()} tabIndex={-1}><Icon name={r.icon} size={16} /><span>{r.label}</span><small>{r.small}</small></Link>
            </li>
          ))}
          {!rows.length && <li style={{ padding: 14 }}><small role="status">{busy ? "Recherche…" : `Aucun résultat pour « ${text} ».`}</small></li>}
        </ul>
      </dialog>
    </>
  );
}
