import "server-only";
import { q } from "@/lib/db";
import { sha256 } from "@/lib/security";

/** Retire ce qui pourrait identifier une personne ou un secret : emails, longs nombres, jetons. */
export const scrub = (s: string) => s.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]").replace(/\b(?=\w*\d)[\w-]{20,}\b/g, "[jeton]").replace(/\+?\d[\d ]{6,}\d/g, "[numéro]").slice(0, 400);

/** Enregistre une erreur technique, regroupée avec ses semblables. N'interrompt jamais l'action en cours. */
export async function logError(source: string, message: string, path = "") {
  const text = scrub(message);
  console.error(`[${source}] ${text}`);
  await q(`INSERT INTO ecom.app_errors (fingerprint, source, message, path) VALUES ($1,$2,$3,$4)
    ON CONFLICT (fingerprint) DO UPDATE SET count = ecom.app_errors.count + 1, last_at = now(), resolved_at = NULL, path = EXCLUDED.path`,
    [sha256(`${source}|${text.replace(/\d+/g, "#")}`).slice(0, 32), source.slice(0, 60), text, scrub(path).slice(0, 200)])
    .catch((e: unknown) => console.error("[erreurs] journal indisponible", e instanceof Error ? e.name : ""));
}
