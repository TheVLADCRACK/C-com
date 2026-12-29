"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/ui/icons";
import { saveTranslations } from "@/server/actions/boutique";

/** Textes d'un contenu et leur version anglaise. Vide : le français reste affiché. */
export function TranslationEditor({ storeSlug, items, from }: { storeSlug: string; items: { fr: string; en: string }[]; from: "site" | "produit" }) {
  const router = useRouter(), [draft, setDraft] = useState<Record<string, string>>({}), [todo, setTodo] = useState(false), [busy, start] = useTransition(), [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const changed = items.filter((i) => draft[i.fr] !== undefined && draft[i.fr] !== i.en), shown = todo ? items.filter((i) => !i.en) : items, left = items.filter((i) => !i.en).length;
  const save = () => start(async () => {
    for (let i = 0; i < changed.length; i += 200) {
      const r = await saveTranslations(storeSlug, changed.slice(i, i + 200).map((x) => ({ fr: x.fr, en: draft[x.fr]! })), from).catch(() => ({ ok: false as const, error: "Enregistrement impossible. Réessayez." }));
      setMsg(r.ok ? { ok: true, text: r.message ?? "Enregistré." } : { ok: false, text: r.error });
      if (!r.ok) return;
    }
    router.refresh();
  });
  if (!items.length) return <p className="muted">Aucun texte à traduire ici.</p>;
  return (
    <div className="nx-grid">
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <span className={`nx-pill ${left ? "wait" : "ok"}`}>{left ? `${left} à traduire sur ${items.length}` : "Tout est traduit"}</span>
        {left > 0 && left < items.length && <label className="nx-check"><input type="checkbox" checked={todo} onChange={(e) => setTodo(e.target.checked)} /> Seulement ceux à traduire</label>}
      </div>
      {shown.map((i) => { const long = i.fr.length > 70 || i.fr.includes("\n"), p = { className: long ? "nx-textarea" : "nx-input", value: draft[i.fr] ?? i.en, lang: "en", placeholder: "Vide : le français reste affiché", onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setDraft((d) => ({ ...d, [i.fr]: e.target.value })); setMsg(null); } }; return (
        <label key={i.fr} className="nx-field"><span style={{ whiteSpace: "pre-line", ...(long && { maxHeight: 160, overflowY: "auto" }) }}>{i.fr}</span>{long ? <textarea {...p} style={{ minHeight: Math.min(320, 48 + i.fr.length / 3) }} /> : <input {...p} />}</label>
      ); })}
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", position: "sticky", bottom: 0, padding: "10px 0", background: "var(--nx-bg)" }}>
        <button type="button" className="nx-btn dark" disabled={busy || !changed.length} onClick={save}><Icon name="check" size={16} /> {busy ? "Enregistrement…" : changed.length ? `Enregistrer (${changed.length})` : "Enregistrer"}</button>
        {msg && <small role={msg.ok ? "status" : "alert"} style={{ color: msg.ok ? "var(--nx-green)" : "var(--nx-red)" }}>{msg.text}</small>}
      </div>
    </div>
  );
}

/** Le même, replié sous une fiche. */
export function EnglishPanel(p: React.ComponentProps<typeof TranslationEditor>) {
  return <section className="nx-panel"><details className="nx-card"><summary><strong>Version anglaise (facultatif)</strong></summary><div style={{ paddingTop: 14 }}><TranslationEditor {...p} /></div></details></section>;
}
