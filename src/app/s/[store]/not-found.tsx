import { hostStore } from "@/components/store/base";
import { loadFront } from "@/components/store/ctx";
import { NotFoundText } from "@/components/store/not-found-text";
import { TemplatePage } from "@/components/store/site";
import { frontStore } from "@/server/front";

/** Next ne donne pas l'adresse demandée à cette page : la boutique est lue dans le nom d'hôte. */
export default async function NotFound() {
  const slug = await hostStore();
  if (!slug || (await frontStore(slug))?.status !== "active") return <NotFoundText />;
  const ctx = await loadFront(Promise.resolve({ store: slug }));
  return <TemplatePage slug="_introuvable" {...ctx} live={false} parts={{ page: <NotFoundText home="/" t={ctx.t} /> }} />;
}
