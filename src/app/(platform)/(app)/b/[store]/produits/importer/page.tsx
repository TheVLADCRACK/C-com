import Link from "next/link";
import { CsvButton } from "@/components/platform/export-buttons";
import { ProductImport } from "@/components/platform/product-import";
import { openStore, type StoreParams } from "@/components/platform/store-ctx";
import { Icon } from "@/components/ui/icons";
import { COLUMNS } from "@/lib/import";

export const metadata = { title: "Importer des produits" };

export default async function Import({ params }: StoreParams) {
  const { store, base } = await openStore(params, "catalogue");
  return (
    <>
      <div className="nx-head"><Link href={`${base}/produits`} className="nx-btn icon" aria-label="Retour aux produits"><Icon name="arrowLeft" size={16} /></Link>
        <div><h1>Importer des produits</h1><p>Rien n'est enregistré avant votre confirmation.</p></div>
        <div className="actions"><CsvButton file="modele-produits" label="Télécharger le modèle" rows={[[...COLUMNS], ["Nom du produit", "REF-01", "Noir", 14900, "", "", "Une phrase courte", "Brouillon"], ["Nom du produit", "REF-02", "Blanc", 14900, "", "", "", ""]]} /></div></div>
      <div className="nx-grid form">
        <section className="nx-panel"><div className="nx-card"><ProductImport storeSlug={store.slug} /></div></section>
        <section className="nx-panel"><header><span className="nx-label">Comment remplir</span></header><div className="nx-card nx-grid" style={{ fontSize: 14 }}>
          <p>Obligatoires : <strong>Nom</strong>, <strong>Référence</strong>, <strong>Prix</strong>.</p>
          <p>Plusieurs lignes au même nom forment un seul produit avec ses variantes.</p>
          <p>Une référence déjà connue : seuls le prix et le prix barré changent.</p>
          <p>Un nouveau produit arrive en brouillon, sauf si Statut vaut « Actif ». Catégorie vide : la première de la boutique.</p>
          <p className="muted">Le stock vient des achats, et les photos s'ajoutent sur chaque fiche.</p>
        </div></section>
      </div>
    </>
  );
}
