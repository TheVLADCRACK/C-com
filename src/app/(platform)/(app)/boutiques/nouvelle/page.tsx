import Link from "next/link";
import { ActionForm } from "@/components/platform/action-form";
import { SlugFields } from "@/components/platform/slug-fields";
import { Icon } from "@/components/ui/icons";
import { rootDomain } from "@/lib/site";
import { THEMES } from "@/lib/themes";
import { createStore } from "@/server/actions/site";
import { requireArea } from "@/server/auth";

export const metadata = { title: "Nouvelle boutique" };

const MODELS = [["complet", "Site complet", "L'accueil du thème, À propos, Livraison, Questions, Contact, Blog, page introuvable et pages légales à compléter."], ["essentiel", "L'essentiel", "Les 4 premières sections de l'accueil du thème."], ["vide", "Page blanche", "La charte du thème, sans section : vous composez tout dans l'éditeur."]] as const;
const radio = (name: string, list: readonly (readonly [string, string, string?])[]) => list.map(([v, label, detail], i) => <label key={v}><input type="radio" name={name} value={v} defaultChecked={i === 0} /><span><b>{label}</b>{detail && <small>{detail}</small>}</span></label>);

export default async function NewStore() {
  await requireArea("console");
  return (
    <>
      <div className="nx-head">
        <Link href="/boutiques" className="nx-btn icon" aria-label="Retour"><Icon name="arrowLeft" size={16} /></Link>
        <div><h1>Créer une boutique</h1><p>Elle reste en brouillon, invisible au public, jusqu'à ce que vous la mettiez en ligne. Son adresse marche tout de suite ; vous pourrez lui relier un domaine dans ses paramètres.</p></div>
      </div>
      <section className="nx-panel" style={{ maxWidth: 760 }}>
        <div className="nx-card" style={{ paddingTop: 24 }}>
          <ActionForm action={createStore} submit="Créer la boutique" className="nx-grid roomy">
            <SlugFields label="Nom de la boutique" name="name" before={`${rootDomain}/s/`} after="" max={40} glue="" />
            <fieldset className="nx-rights"><legend>Point de départ</legend>{radio("model", MODELS)}</fieldset>
            <fieldset className="nx-rights"><legend>Thème</legend>
              <div className="nx-themes">{THEMES.map((t, i) => <label key={t.id}><input type="radio" name="theme" value={t.id} defaultChecked={i === 0} /><img src={`/tabula/thumbs/${t.home[0]}.webp`} alt="" loading="lazy" /><b>{t.label}</b><small>{t.detail}</small></label>)}</div>
              <small>Couleurs, titres, en-tête et sections restent modifiables à tout moment dans l'éditeur.</small>
            </fieldset>
          </ActionForm>
        </div>
      </section>
    </>
  );
}
