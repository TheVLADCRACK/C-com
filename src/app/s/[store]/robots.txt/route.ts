import { storeUrl } from "@/lib/site";
import { frontStore } from "@/server/front";

export async function GET(_: Request, { params }: { params: Promise<{ store: string }> }) {
  const store = await frontStore((await params).store);
  const body = store?.status === "active" ? `User-agent: *\nDisallow: /panier\nDisallow: /commande\nDisallow: /recherche\nDisallow: /suivi-commande\nSitemap: ${storeUrl(store.slug, "/plan-du-site.xml")}\n` : "User-agent: *\nDisallow: /\n";
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
