import "server-only";
import { z } from "zod";
import { COUNTRY, isFcfa } from "@/lib/countries";
import { q } from "@/lib/db";
import { logError } from "@/server/errors";

const CODES = [...new Set(Object.values(COUNTRY).map((c) => c.cur))].filter((c) => !isFcfa(c));
// Cours publics (CC0, sans clé), publiés chaque jour ; le second domaine prend le relais.
const URLS = ["https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xaf.min.json", "https://latest.currency-api.pages.dev/v1/currencies/xaf.min.json"];
const Rates = z.object({ xaf: z.record(z.string(), z.number()) });

export const getRates = async (): Promise<Record<string, number>> =>
  Object.fromEntries((await q<{ code: string; rate: string }>("SELECT code, rate FROM ecom.rates")).map((r) => [r.code, Number(r.rate)]));

/** Met les cours à jour, au plus deux fois par jour. Un écart de plus de 30 % d'un coup est refusé : c'est une erreur de la source. */
export async function refreshRates(): Promise<void> {
  const known = await q<{ code: string; rate: string; fresh: boolean }>("SELECT code, rate, updated_at > now() - interval '12 hours' fresh FROM ecom.rates");
  if (CODES.every((c) => known.some((k) => k.code === c && k.fresh))) return;
  for (const url of URLS) {
    try {
      const { xaf } = Rates.parse(await (await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" })).json());
      const rows = CODES.flatMap((code) => {
        const rate = xaf[code.toLowerCase()], old = Number(known.find((k) => k.code === code)?.rate ?? 0);
        return rate && rate > 0 && (!old || Math.abs(rate / old - 1) <= 0.3) ? [{ code, rate }] : [];
      });
      if (!rows.length) continue;
      await q("INSERT INTO ecom.rates (code, rate) SELECT * FROM unnest($1::text[], $2::numeric[]) ON CONFLICT (code) DO UPDATE SET rate = EXCLUDED.rate, updated_at = now()", [rows.map((r) => r.code), rows.map((r) => String(r.rate))]);
      return;
    } catch { /* source suivante */ }
  }
  await logError("cours des monnaies", "Aucune source de cours n'a répondu : les derniers cours connus restent utilisés.");
}
