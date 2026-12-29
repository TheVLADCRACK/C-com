import { storeUrl } from "@/lib/site";
import { frontCatalog, frontPageLinks, frontPosts, frontStore } from "@/server/front";

export async function GET(_: Request, { params }: { params: Promise<{ store: string }> }) {
  const store = await frontStore((await params).store);
  if (store?.status !== "active") return new Response(null, { status: 404 });
  const [{ products }, posts, pages] = await Promise.all([frontCatalog(store.id), frontPosts(store.id), frontPageLinks(store.id)]);
  const paths = ["/", "/shop", "/blog", "/contact", ...products.filter((p) => p.status === "active").map((p) => `/produits/${p.slug}`), ...posts.map((p) => `/blog/${p.slug}`), ...pages.map((p) => `/${p.slug}`)];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${storeUrl(store.slug, encodeURI(p))}</loc></url>`).join("")}</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
