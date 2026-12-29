import { deepT } from "@/lib/i18n";
import { defaultSections, isTemplate } from "@/lib/templates";
import type { Section } from "@/lib/types";
import { frontPage } from "@/server/front";
import type { StoreFull } from "@/server/repo";
import { tabulaCss } from "@/server/tabula";
import { Core, LiveSections, type Parts, Sections, type SectionData } from "./sections";
import { TabulaView } from "./tabula";

type SiteProps = { sections: Section[]; data: SectionData; base: string; live: boolean; parts?: Parts };

/** Page composée. En ligne : rendu serveur, avec le seul CSS utilisé. Dans l'éditeur : aperçu piloté par messages. */
export async function Site({ sections: written, data, base, live, parts = {} }: SiteProps) {
  const sections = live ? written : deepT(written, data.dict);
  const css = await tabulaCss(sections, live), shown = sections.filter((s) => s.enabled);
  return (
    <>
      {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
      {live ? <LiveSections sections={sections} data={data} parts={parts} /> : shown.map((s, i) => (s.type === "tabula"
        ? <TabulaView key={s.id} s={s} previous={shown[i - 1]} base={base} data={data} edit={false} />
        : s.type === "core" ? <Core key={s.id} s={s} parts={parts} /> : <Sections key={s.id} sections={[s]} data={data} />))}
    </>
  );
}

/** Page fixe : la composition enregistrée dans l'éditeur, sinon ses éléments d'origine. */
export async function TemplatePage({ slug, store, ...rest }: Omit<SiteProps, "sections"> & { slug: string; store: StoreFull }) {
  if (!isTemplate(slug)) throw new Error(`Modèle inconnu : ${slug}`);
  const saved = await frontPage(store.id, slug);
  return <Site {...rest} sections={saved?.sections ?? defaultSections(slug, store.settings.productPage)} />;
}
export type Live = { apercu?: string };
