import { one } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Pour un moniteur externe : 200 si l'application et la base répondent. « app » permet de reconnaître un domaine relié (setStoreDomain). */
export async function GET() {
  try { await one("SELECT 1"); return Response.json({ ok: true, app: "c-com" }); } catch { return Response.json({ ok: false }, { status: 503 }); }
}
