"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/ui/icons";
import { xaf } from "@/lib/format";
import { importProducts, type ImportReport } from "@/server/actions/boutique";

/** Fichier → aperçu → confirmation. Le même fichier est relu par le serveur au moment d'enregistrer. */
export function ProductImport({ storeSlug }: { storeSlug: string }) {
  const router = useRouter(), [file, setFile] = useState<File | null>(null), [r, setR] = useState<ImportReport | null>(null), [busy, start] = useTransition();
  const send = (f: File, confirm: boolean) => start(async () => {
    const fd = new FormData(); fd.append("file", f); if (confirm) fd.append("confirm", "1");
    setR(await importProducts(storeSlug, fd).catch(() => ({ ok: false as const, error: "Envoi impossible. Vérifiez la connexion et réessayez." })));
    if (confirm) router.refresh();
  });
  const n = (x: number, one: string, many: string) => `${x} ${x > 1 ? many : one}`;
  return (
    <div className="nx-grid">
      <label className="nx-new" style={{ minHeight: 120 }}><Icon name="upload" /><span><strong>{file ? file.name : "Choisir un fichier Excel ou CSV"}</strong><br /><small>.xlsx ou .csv, 5 Mo et 2 000 lignes au plus</small></span>
        <input type="file" accept=".xlsx,.csv,text/csv" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setR(null); send(f, false); } e.target.value = ""; }} /></label>
      {busy && <p className="muted" role="status">Lecture du fichier…</p>}
      {r && !r.ok && <p role="alert" className="nx-alert" style={{ color: "var(--nx-red)" }}>{r.error}</p>}
      {r?.ok && r.done && <p role="status" className="nx-alert" style={{ color: "var(--nx-green)" }}>Import terminé : {n(r.created, "produit créé", "produits créés")}, {n(r.updated, "mis à jour", "mis à jour")}. Ajoutez les photos, puis mettez-les en ligne.</p>}
      {r?.ok && !r.done && <>
        {r.errors.length > 0 && <div role="alert" className="nx-alert"><strong>À corriger dans le fichier avant l'import</strong><ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{r.errors.map((e) => <li key={e}>{e}</li>)}</ul></div>}
        {r.sample.length > 0 && <div className="nx-tablewrap"><table className="nx-table">
          <thead><tr><th scope="col">Produit</th><th scope="col" className="right">Variantes</th><th scope="col" className="right">Prix</th><th scope="col">Effet</th></tr></thead>
          <tbody>{r.sample.map((p) => <tr key={p.name}><td>{p.name}</td><td className="right mono">{p.variants}</td><td className="right mono">{xaf(p.price)}</td><td><span className={`nx-pill ${p.known ? "info" : "ok"}`}>{p.known ? "Prix mis à jour" : "Nouveau"}</span></td></tr>)}</tbody>
        </table></div>}
        {!r.errors.length && r.sample.length > 0 && file && <button type="button" className="nx-btn dark" style={{ justifySelf: "start" }} disabled={busy} onClick={() => send(file, true)}><Icon name="check" size={16} /> Importer {n(r.created + r.updated, "produit", "produits")}</button>}
        {!r.errors.length && !r.sample.length && <p className="muted">Aucune ligne dans ce fichier.</p>}
      </>}
    </div>
  );
}
