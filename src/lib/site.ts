// Adresse publique des boutiques : <boutique>.<ROOT_DOMAIN>, valeur fixée à la construction (next.config.ts).
const ROOT = process.env.ROOT_DOMAIN ?? "localhost:3000";
export const rootDomain = ROOT;
export const storeHost = (slug: string) => `${slug}.${ROOT}`;
export const storeUrl = (slug: string, path = "") => `${ROOT.startsWith("localhost") ? "http" : "https"}://${storeHost(slug)}${path}`;
