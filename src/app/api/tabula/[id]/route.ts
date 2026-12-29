import { currentStaff } from "@/server/auth";
import { library } from "@/server/tabula";

/** Une section de la bibliothèque (arbre et CSS), chargée quand on l'ajoute dans l'éditeur. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentStaff())) return new Response("Non autorisé", { status: 401 });
  const { id } = await params, { blocks } = await library();
  if (!Object.hasOwn(blocks, id)) return new Response("Section inconnue", { status: 404 });
  return Response.json(blocks[id], { headers: { "Cache-Control": "private, max-age=3600" } });
}
