import { headers } from "next/headers";
import { cache } from "react";

const ROOT = (process.env.ROOT_DOMAIN ?? "localhost:3000").toLowerCase();

/** Boutique visée par le nom d'hôte, ou "" sur l'hôte de l'outil. */
export const hostStore = async () => {
  const host = ((await headers()).get("host") ?? "").toLowerCase();
  return host.endsWith(`.${ROOT}`) ? host.slice(0, -ROOT.length - 1) : "";
};

/** Préfixe des liens : vide sur <boutique>.<domaine>, « /s/<boutique> » sur l'hôte de l'outil (aperçu). */
export const getBase = cache(async (slug: string) => {
  const host = ((await headers()).get("host") ?? "").toLowerCase();
  return host === `${slug}.${ROOT}` ? "" : `/s/${slug}`;
});
