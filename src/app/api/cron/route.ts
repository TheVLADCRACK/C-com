import { env } from "@/lib/env";
import { safeEqual } from "@/lib/security";
import { maintain } from "@/server/payments";

export const dynamic = "force-dynamic";

/** À appeler toutes les 5 minutes (planificateur Hostinger ou Vercel) avec « Authorization: Bearer CRON_SECRET ». */
export async function GET(req: Request) {
  if (!safeEqual(req.headers.get("authorization") ?? "", `Bearer ${env().CRON_SECRET}`)) return new Response("Non autorisé", { status: 401 });
  return Response.json({ ok: true, ran: await maintain() });
}
