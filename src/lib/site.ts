// Adresse publique d'une boutique : son domaine s'il est relié, sinon <ROOT_DOMAIN>/s/<boutique>, qui marche dès la création.
// ROOT_DOMAIN est l'hôte de l'outil, fixé à la construction (next.config.ts).
const ROOT = (process.env.ROOT_DOMAIN ?? "localhost:3000").toLowerCase();
export const rootDomain = ROOT;
export const isLocal = ROOT.startsWith("localhost");
/** Sous-domaines de l'outil lui-même : jamais une boutique. */
export const RESERVED = ["app", "www", "admin", "api"];
/** Domaine complet, sans https ni port : ni adresse IP ni « localhost ». */
export const DOMAIN = /^(?=.{4,100}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

type Addressed = { slug: string; settings: { domain: string } };
export const storeHost = (s: Addressed) => s.settings.domain || `${ROOT}/s/${s.slug}`;
export const storeUrl = (s: Addressed, path = "") => `${isLocal ? "http" : "https"}://${storeHost(s)}${path}`;

/** Boutique visée par un nom d'hôte : son nom court (<boutique>.<ROOT_DOMAIN>) ou son domaine ; "" sur l'hôte de l'outil. */
export function storeKey(rawHost: string | null): string {
  const host = (rawHost ?? "").toLowerCase();
  if (host.endsWith(`.${ROOT}`)) {
    const sub = host.slice(0, -ROOT.length - 1);
    return /^[a-z0-9-]{2,40}$/.test(sub) && !RESERVED.includes(sub) ? sub : "";
  }
  const name = host.replace(/:\d+$/, "");
  return host !== ROOT && DOMAIN.test(name) ? name.replace(/^www\./, "") : "";
}
