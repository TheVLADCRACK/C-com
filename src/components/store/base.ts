import { headers } from "next/headers";
import { cache } from "react";
import { storeKey } from "@/lib/site";

/** Boutique visée par le nom d'hôte (nom court ou domaine), ou "" sur l'hôte de l'outil. */
export const hostStore = async () => storeKey((await headers()).get("host"));

/** Préfixe des liens : vide sur l'adresse propre de la boutique, « /s/<boutique> » sur l'hôte de l'outil. */
export const getBase = cache(async (slug: string) => ((await hostStore()) ? "" : `/s/${slug}`));
