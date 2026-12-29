"use client";
import type { Section } from "@/lib/types";

type Legacy = Exclude<Section, { type: "tabula" | "core" }>;
type Kind = "text" | "area" | "product" | "check" | "count" | "lines" | "faq";

export const LEGACY: Record<Legacy["type"], { label: string; fields: [string, string, Kind][] }> = {
  hero: { label: "Bannière d'accueil", fields: [["eyebrow", "Sur-titre", "text"], ["title", "Titre", "text"], ["text", "Texte", "area"], ["ctaLabel", "Bouton principal", "text"], ["ctaHref", "Lien", "text"], ["secondaryLabel", "Bouton secondaire", "text"], ["secondaryHref", "Lien", "text"], ["productSlug", "Produit mis en avant", "product"]] },
  trust: { label: "Garanties", fields: [["items", "Une garantie par ligne", "lines"]] },
  categories: { label: "Catégories", fields: [["title", "Titre", "text"]] },
  products: { label: "Grille de produits", fields: [["title", "Titre", "text"], ["tabs", "Onglets par catégorie", "check"], ["limit", "Nombre de produits", "count"]] },
  featured: { label: "Produit vedette", fields: [["title", "Titre", "text"], ["text", "Texte (vide : description du produit)", "area"], ["productSlug", "Produit", "product"]] },
  imageText: { label: "Image et texte", fields: [["title", "Titre", "text"], ["text", "Texte", "area"], ["productSlug", "Produit", "product"], ["ctaLabel", "Bouton", "text"], ["ctaHref", "Lien", "text"], ["reverse", "Image à droite", "check"]] },
  banner: { label: "Bandeau sombre", fields: [["title", "Titre", "text"], ["text", "Texte", "area"], ["ctaLabel", "Bouton", "text"], ["ctaHref", "Lien", "text"]] },
  richtext: { label: "Texte libre", fields: [["title", "Titre", "text"], ["text", "Texte", "area"]] },
  faq: { label: "Questions fréquentes", fields: [["title", "Titre", "text"], ["items", "Une question, sa réponse à la ligne, puis une ligne vide", "faq"]] },
  posts: { label: "Articles du blog", fields: [["title", "Titre", "text"]] },
  newsletter: { label: "Inscription WhatsApp", fields: [["title", "Titre", "text"], ["text", "Texte", "area"]] },
};

const toFaq = (v: string) => v.split(/\n\s*\n/).map((b) => { const [q = "", ...a] = b.split("\n"); return { q: q.trim(), a: a.join(" ").trim() }; }).filter((x) => x.q).slice(0, 12);

/** Champs des sections d'avant Tabula, encore utilisées par la première boutique. */
export function LegacyFields({ s, products, onChange }: { s: Legacy; products: { slug: string; name: string }[]; onChange: (patch: Record<string, unknown>) => void }) {
  const v = s as unknown as Record<string, unknown>;
  return LEGACY[s.type].fields.map(([k, label, kind]) => {
    const x = v[k];
    if (kind === "check") return <label key={k} className="nx-check"><input type="checkbox" checked={!!x} onChange={(e) => onChange({ [k]: e.target.checked })} /> {label}</label>;
    return (
      <label key={k} className="nx-field"><span>{label}</span>
        {kind === "text" ? <input className="nx-input" value={String(x)} onChange={(e) => onChange({ [k]: e.target.value })} />
          : kind === "count" ? <input className="nx-input" type="number" min={1} max={24} value={Number(x)} onChange={(e) => onChange({ [k]: Math.max(1, Math.min(24, Number(e.target.value) || 1)) })} />
          : kind === "product" ? <select className="nx-select" value={String(x)} onChange={(e) => onChange({ [k]: e.target.value })}><option value="">Premier du catalogue</option>{products.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}</select>
          // Texte libre pendant la frappe : la liste n'est relue qu'à la sortie du champ.
          : kind === "faq" ? <textarea className="nx-textarea" rows={8} defaultValue={(x as { q: string; a: string }[]).map((i) => `${i.q}\n${i.a}`).join("\n\n")} onBlur={(e) => onChange({ [k]: toFaq(e.target.value) })} />
          : kind === "lines" ? <textarea className="nx-textarea" rows={4} value={(x as string[]).join("\n")} onChange={(e) => onChange({ [k]: e.target.value.split("\n").slice(0, 6) })} />
          : <textarea className="nx-textarea" rows={3} value={String(x)} onChange={(e) => onChange({ [k]: e.target.value })} />}
      </label>
    );
  });
}
