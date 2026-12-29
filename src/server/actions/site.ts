"use server";
// Site d'une boutique : accueil, pages et création à partir de la bibliothèque Tabula.
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { starterPages } from "@/data/pages";
import { one, q, tx } from "@/lib/db";
import { personalize } from "@/lib/tabula";
import { ALERTS } from "@/lib/telegram";
import { isTemplate, TEMPLATES, templateError } from "@/lib/templates";
import { applyTheme, THEMES } from "@/lib/themes";
import type { Section } from "@/lib/types";
import { audit, FRONT_TAG, requirePermission } from "@/server/auth";
import { getStore } from "@/server/repo";
import { reviewCount, SectionsIn, ThemeIn } from "@/server/sections";
import { library } from "@/server/tabula";
import { alertTeam } from "@/server/telegram";
import type { ActionResult } from "./manage";

const fail = (error: string): ActionResult => ({ ok: false, error });
const Slug = z.string().regex(/^[a-z0-9-]{2,60}$/);
/** Adresses déjà prises par les pages fixes de la boutique. */
const TAKEN = new Set(["shop", "blog", "panier", "commande", "contact", "produits", "recherche", "suivi-commande"]);

async function ctx(storeSlug: string) {
  const store = await getStore(Slug.parse(storeSlug));
  if (!store) throw new Error("Boutique introuvable");
  const staff = await requirePermission("content.publish", store.id);
  return { staff, store };
}
const refresh = (slug: string) => { revalidatePath(`/b/${slug}`, "layout"); revalidatePath(`/s/${slug}`, "layout"); revalidateTag(FRONT_TAG, { expire: 0 }); };

/** Enregistre l'accueil (page vide) ou une page. Sur une boutique en ligne, aucun texte d'exemple ne doit rester. */
export async function publishSite(storeSlug: string, page: string, input: { sections: unknown; theme: unknown }): Promise<ActionResult> {
  const { staff, store } = await ctx(storeSlug);
  const sections = SectionsIn.safeParse(input.sections), theme = ThemeIn.safeParse(input.theme);
  if (!sections.success || !theme.success) return fail("Un lien ou une image n'est pas valide. Vérifiez la dernière modification.");
  const wrong = templateError(page, sections.data);
  if (wrong) return fail(wrong);
  const left = reviewCount(sections.data);
  if (left && store.status === "active") return fail(`${left} texte${left > 1 ? "s" : ""} d'exemple à remplacer ou confirmer avant de publier.`);
  const body = JSON.stringify(sections.data);
  if (isTemplate(page)) {
    await q("INSERT INTO ecom.pages (store_id, slug, title, body_md, sections) VALUES ($1,$2,$3,'',$4) ON CONFLICT (store_id, slug) DO UPDATE SET sections = excluded.sections", [store.id, page, TEMPLATES[page]!.label, body]);
    await q("UPDATE ecom.stores SET theme = $2 WHERE id = $1", [store.id, theme.data]);
  } else if (page) {
    const r = await q("UPDATE ecom.pages SET sections = $3 WHERE store_id = $1 AND slug = $2 RETURNING id", [store.id, Slug.parse(page), body]);
    if (!r.length) return fail("Page introuvable.");
    await q("UPDATE ecom.stores SET theme = $2 WHERE id = $1", [store.id, theme.data]);
  } else await q("UPDATE ecom.stores SET sections = $2, theme = $3 WHERE id = $1", [store.id, body, theme.data]);
  await audit(staff, store.id, "Site publié (éditeur)", page || "accueil", { sections: sections.data.length });
  refresh(store.slug);
  return { ok: true, message: store.status === "active" ? "Publié." : "Enregistré. La boutique est encore en brouillon." };
}

const NewPage = z.object({ title: z.string().trim().min(2).max(120), slug: Slug.refine((s) => !TAKEN.has(s)) }).strict();

export async function createPage(storeSlug: string, _: ActionResult | undefined, f: FormData): Promise<ActionResult> {
  const { staff, store } = await ctx(storeSlug);
  const d = NewPage.safeParse({ title: String(f.get("title") ?? ""), slug: String(f.get("slug") ?? "").toLowerCase() });
  if (!d.success) return fail("Titre obligatoire, et adresse en minuscules, chiffres et tirets, différente des pages de la boutique.");
  const r = await q("INSERT INTO ecom.pages (store_id, slug, title, body_md) VALUES ($1,$2,$3,'') ON CONFLICT DO NOTHING RETURNING id", [store.id, d.data.slug, d.data.title]);
  if (!r.length) return fail("Une page utilise déjà cette adresse.");
  await audit(staff, store.id, "Page créée", d.data.slug);
  refresh(store.slug);
  redirect(`/b/${store.slug}/editeur?page=${d.data.slug}`);
}

export async function deletePage(storeSlug: string, slug: string): Promise<void> {
  const { staff, store } = await ctx(storeSlug);
  const r = await q("DELETE FROM ecom.pages WHERE store_id = $1 AND slug = $2 RETURNING id", [store.id, Slug.parse(slug)]);
  if (r.length) await audit(staff, store.id, "Page supprimée", slug);
  refresh(store.slug);
  redirect(`/b/${store.slug}/pages`);
}

/** Blocs des modèles qui affirment des faits que la boutique ne peut pas tenir : faux résultats, faux avis, code promo, délais et retours français. */
const FALSE_CLAIMS = new Set(["maison-resultats", "page-a-propos-5", "page-a-propos-6", "page-contact-3", "page-contact-4"]);
/** Pages livrées avec un modèle Tabula : [modèle, adresse, titre]. */
const FIXED: [string, string, string][] = [["a-propos", "a-propos", "À propos"], ["contact", "_contact", TEMPLATES._contact!.label], ["blog", "_blog", TEMPLATES._blog!.label], ["erreur", "_introuvable", TEMPLATES._introuvable!.label]];
const RESERVED = ["app", "www", "admin", "api"];
const NewStore = z.object({
  name: z.string().trim().min(2).max(60), slug: z.string().regex(/^[a-z0-9-]{2,40}$/).refine((s) => !RESERVED.includes(s)),
  theme: z.enum(THEMES.map((t) => t.id) as [string, ...string[]]), model: z.enum(["complet", "essentiel", "vide"]),
}).strict();

export async function createStore(_: ActionResult | undefined, f: FormData): Promise<ActionResult> {
  const staff = await requirePermission("stores.create");
  const d = NewStore.safeParse(Object.fromEntries(["name", "slug", "theme", "model"].map((k) => [k, String(f.get(k) ?? "")])));
  if (!d.success) return fail("Nom et adresse (minuscules, chiffres, tirets) obligatoires.");
  const v = d.data;
  if (await one("SELECT 1 FROM ecom.stores WHERE slug = $1", [v.slug])) return fail("Cette adresse est déjà prise.");

  const lib = await library(), titles = new Map(lib.index.map((b) => [b.id, b.title]));
  const build = (ids: string[]): Section[] => ids.map((block) => {
    const tree = personalize(lib.blocks[block]!.tree, { name: v.name, phone: "", email: "", hours: "" });
    return { id: crypto.randomUUID().slice(0, 8), type: "tabula", enabled: true, block, name: titles.get(block) ?? tree.n ?? "Section", tree };
  });
  const chosen = THEMES.find((t) => t.id === v.theme)!, theme = applyTheme(chosen);
  const sections = v.model === "vide" ? [] : build(v.model === "complet" ? chosen.home : chosen.home.slice(0, 4));

  await tx(async (t) => {
    const s = (await t.one<{ id: string }>("INSERT INTO ecom.stores (slug, name, status, logo, favicon, theme, sections, settings) VALUES ($1,$2,'draft','/logo.svg','/logo.svg',$3,$4,$5) RETURNING id",
      [v.slug, v.name, theme, JSON.stringify(sections), { eurRate: 656, taxRate: 0.25, lowStock: 5, lists: {} }]))!;
    await t.q("INSERT INTO ecom.categories (store_id, slug, path, name) VALUES ($1,'general','general','Général')", [s.id]);
    if (v.model === "complet") {
      for (const p of starterPages(v.name)) await t.q("INSERT INTO ecom.pages (store_id, slug, title, body_md) VALUES ($1,$2,$3,$4)", [s.id, p.slug, p.title, p.body]);
      for (const [model, slug, title] of FIXED)
        await t.q("INSERT INTO ecom.pages (store_id, slug, title, body_md, sections) VALUES ($1,$2,$3,'',$4)", [s.id, slug, title, JSON.stringify(build(lib.pages[model]!.filter((b) => !FALSE_CLAIMS.has(b))))]);
    }
    await t.q("INSERT INTO ecom.audit_log (store_id, actor_id, actor_name, action, target) VALUES ($1,$2,$3,'Boutique créée',$4)", [s.id, staff.id, staff.name, v.slug]);
  });
  await alertTeam(ALERTS.store(v.name, "créée", staff.name));
  revalidatePath("/", "layout");
  revalidateTag(FRONT_TAG, { expire: 0 });
  redirect(`/b/${v.slug}/editeur`);
}
