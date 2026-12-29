import { one } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Pour un moniteur externe : 200 si l'application et la base répondent. Aucun détail n'est donné. */
export async function GET() {
  try { await one("SELECT 1"); return Response.json({ ok: true }); } catch { return Response.json({ ok: false }, { status: 503 }); }
}
