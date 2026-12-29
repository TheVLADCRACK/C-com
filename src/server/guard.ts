import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import type { Permission } from "@/lib/access";
import { FRONT_TAG, requirePermission, type Staff } from "@/server/auth";
import { getStore, type StoreFull } from "@/server/repo";

/** En tête de chaque action de l'outil : boutique de l'adresse, session et permission sur cette boutique. */
export async function storeCtx(storeSlug: string, permission: Permission): Promise<{ staff: Staff; store: StoreFull }> {
  const store = await getStore(z.string().regex(/^[a-z0-9-]{2,40}$/).parse(storeSlug));
  if (!store) throw new Error("Boutique introuvable");
  return { staff: await requirePermission(permission, store.id), store };
}
/** Après une écriture visible des clients : l'outil et la boutique publique relisent la base. */
export const refreshStore = (slug: string) => { revalidatePath(`/b/${slug}`, "layout"); revalidatePath(`/s/${slug}`, "layout"); revalidateTag(FRONT_TAG, { expire: 0 }); };
