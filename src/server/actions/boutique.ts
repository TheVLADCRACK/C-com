"use server";
// Formulaire de commande, fenêtres, pays, anglais, import de produits, retours en stock. Même règle partout :
// session + permission sur la boutique, Zod strict, écriture filtrée par store_id, journal d'audit.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type Checkout, FIELDS } from "@/lib/checkout";
import { COUNTRY, isCountry } from "@/lib/countries";
import { fold } from "@/lib/crm";
import { one, q, tx } from "@/lib/db";
import { slugify } from "@/lib/format";
import { needsPromo, type PopupKind } from "@/lib/popup";
import { readProducts } from "@/lib/import";
import { sha256 } from "@/lib/security";
import { readSheet } from "@/lib/sheet";
import { audit } from "@/server/auth";
import { refreshStore, storeCtx } from "@/server/guard";
import { refreshRates } from "@/server/rates";
import type { ActionResult } from "./manage";

const fail = (error: string) => ({ ok: false as const, error });
const text = (max: number) => z.string().trim().max(max);
const setSetting = (storeId: string, key: string, value: unknown) => q("UPDATE ecom.stores SET settings = settings || jsonb_build_object($2::text, $3::jsonb) WHERE id = $1", [storeId, key, JSON.stringify(value)]);

/* ───────────── Formulaire de commande ───────────── */

const mode = z.enum(["off", "on", "required"]);
const CheckoutIn = z.object({
  fields: z.object({ whatsapp: z.enum(["off", "on"]), email: mode, neighborhood: mode, landmark: mode, note: mode }).strict(),
  custom: z.array(z.object({ id: z.string().regex(/^x[a-z0-9]{4,12}$/), label: text(60).min(2), required: z.boolean(), options: z.array(text(80).min(1)).max(20) }).strict()).max(8),
  promo: z.boolean(),
}).strict();

export async function saveCheckout(storeSlug: string, input: Checkout): Promise<ActionResult> {
  const { staff, store } = await storeCtx(storeSlug, "settings.update"), d = CheckoutIn.safeParse(input);
  if (!d.success) return fail("Chaque champ ajouté doit avoir un nom (2 à 60 caractères). 8 champs et 20 choix au plus.");
  if (new Set(d.data.custom.map((c) => c.id)).size !== d.data.custom.length) return fail("Deux champs ont le même identifiant : rechargez la page.");
  await setSetting(store.id, "checkout", d.data);
  await audit(staff, store.id, "Formulaire de commande modifié", store.slug, { masqués: FIELDS.filter((f) => d.data.fields[f.key] === "off").map((f) => f.label), ajoutés: d.data.custom.map((c) => c.label) });
  refreshStore(store.slug);
  return { ok: true, message: "Formulaire enregistré." };
}

/* ───────────── Fenêtres ───────────── */

const PopupIn = z.object({
  kind: z.enum(["bienvenue", "code", "contact", "annonce", "rebours"]), name: text(60).min(2), active: z.boolean(), promotionId: z.uuid().nullable(), page: z.enum(["toutes", "accueil", "shop", "produit"]), delay: z.number().int().min(0).max(120),
  title: text(80).min(2), message: text(300), image: z.union([z.literal(""), z.url().max(500).refine((s) => s.startsWith(`${process.env.AWS_ENDPOINT_URL_S3}/`))]), button: text(40),
  href: z.string().trim().max(300).refine((s) => /^\/(?!\/)[^\s\\]*$/.test(s) || /^https:\/\/[^\s]+$/.test(s)), ask: z.enum(["whatsapp", "email", "deux"]), askName: z.boolean(),
}).strict();

export async function savePopup(storeSlug: string, input: z.input<typeof PopupIn>, id?: string): Promise<ActionResult> {
  const { staff, store } = await storeCtx(storeSlug, "content.publish"), r = PopupIn.safeParse(input);
  if (!r.success) return fail({ name: "Donnez un nom à la fenêtre.", title: "Écrivez un titre.", href: "Lien : une adresse de la boutique (/shop) ou un lien https://.", delay: "Délai : de 0 à 120 secondes." }[String(r.error.issues[0]?.path[0])] ?? "Vérifiez les champs.");
  const d = r.data;
  if (id !== undefined && !z.uuid().safeParse(id).success) return fail("Fenêtre introuvable.");
  const promo = d.promotionId ? await one<{ code: string | null; ends_at: Date | null }>("SELECT code, ends_at FROM ecom.promotions WHERE store_id = $1 AND id = $2", [store.id, d.promotionId]) : undefined;
  if (d.promotionId && !promo) return fail("Promotion introuvable.");
  if (needsPromo(d.kind) && !promo) return fail("Choisissez la promotion à montrer.");
  if ((d.kind === "code" || (d.kind === "contact" && promo)) && !promo?.code) return fail("Choisissez une promotion qui a un code.");
  if (d.kind === "rebours" && !promo?.ends_at) return fail("Choisissez une promotion qui a une date de fin.");
  const v = [store.id, d.kind, d.name, d.active, d.promotionId, d.page, d.delay, d.title, d.message, d.image, d.button, d.href, d.ask, d.askName];
  const row = id
    ? await one("UPDATE ecom.popups SET kind=$2, name=$3, active=$4, promotion_id=$5, page=$6, delay=$7, title=$8, message=$9, image=$10, button=$11, href=$12, ask=$13, ask_name=$14 WHERE store_id = $1 AND id = $15 RETURNING id", [...v, id])
    : await one("INSERT INTO ecom.popups (store_id, kind, name, active, promotion_id, page, delay, title, message, image, button, href, ask, ask_name) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id", v);
  if (!row) return fail("Fenêtre introuvable.");
  await audit(staff, store.id, id ? "Fenêtre modifiée" : "Fenêtre créée", d.name, { modèle: d.kind satisfies PopupKind, active: d.active });
  refreshStore(store.slug);
  return { ok: true, message: "Fenêtre enregistrée." };
}

export async function setPopup(storeSlug: string, id: string, action: "on" | "off" | "delete"): Promise<ActionResult> {
  const { staff, store } = await storeCtx(storeSlug, "content.publish");
  if (!z.uuid().safeParse(id).success || !["on", "off", "delete"].includes(action)) return fail("Fenêtre introuvable.");
  const r = action === "delete" ? await one<{ name: string }>("DELETE FROM ecom.popups WHERE store_id = $1 AND id = $2 RETURNING name", [store.id, id])
    : await one<{ name: string }>("UPDATE ecom.popups SET active = $3 WHERE store_id = $1 AND id = $2 RETURNING name", [store.id, id, action === "on"]);
  if (!r) return fail("Fenêtre introuvable.");
  await audit(staff, store.id, { on: "Fenêtre activée", off: "Fenêtre désactivée", delete: "Fenêtre supprimée" }[action], r.name);
  refreshStore(store.slug);
  return { ok: true };
}

/* ───────────── Pays livrés ───────────── */

export async function saveCountries(storeSlug: string, _: ActionResult | undefined, f: FormData): Promise<ActionResult> {
  const { staff, store } = await storeCtx(storeSlug, "delivery.update");
  const first = String(f.get("first") ?? ""), list = [...new Set([first, ...f.getAll("country").map(String)])].filter(isCountry);
  if (!list.length || !isCountry(first)) return fail("Choisissez le pays principal.");
  await setSetting(store.id, "countries", list);
  await audit(staff, store.id, "Pays livrés modifiés", store.slug, { pays: list });
  await refreshRates();
  refreshStore(store.slug);
  return { ok: true, message: list.length > 1 ? `Enregistré : ${list.map((c) => COUNTRY[c]!.name).join(", ")}. Ajoutez au moins une ville par pays.` : "Enregistré." };
}

/* ───────────── Anglais ───────────── */

const TranslationsIn = z.array(z.object({ fr: z.string().min(1).max(60_000), en: z.string().max(60_000) }).strict()).min(1).max(200);
/** Traductions rangées par texte français : une même phrase n'est traduite qu'une fois. Vide : la traduction est retirée. */
export async function saveTranslations(storeSlug: string, input: { fr: string; en: string }[], from: "site" | "produit" = "site"): Promise<ActionResult> {
  const { staff, store } = await storeCtx(storeSlug, from === "produit" ? "catalog.update" : "content.publish"), d = TranslationsIn.safeParse(input);
  if (!d.success) return fail("Texte trop long.");
  const set = d.data.filter((x) => x.en.trim()), del = d.data.filter((x) => !x.en.trim());
  if (set.length) await q("INSERT INTO ecom.translations (store_id, key, fr, en) SELECT $1, * FROM unnest($2::text[], $3::text[], $4::text[]) ON CONFLICT (store_id, key) DO UPDATE SET en = EXCLUDED.en, updated_at = now()",
    [store.id, set.map((x) => sha256(x.fr)), set.map((x) => x.fr), set.map((x) => x.en.trim())]);
  if (del.length) await q("DELETE FROM ecom.translations WHERE store_id = $1 AND key = ANY($2::text[])", [store.id, del.map((x) => sha256(x.fr))]);
  await audit(staff, store.id, "Textes anglais modifiés", store.slug, { enregistrés: set.length, retirés: del.length });
  refreshStore(store.slug);
  return { ok: true, message: "Textes anglais enregistrés." };
}

/* ───────────── Retour en stock ───────────── */

export async function alertDone(storeSlug: string, id: string): Promise<ActionResult> {
  const { staff, store } = await storeCtx(storeSlug, "orders.update");
  if (!z.uuid().safeParse(id).success) return fail("Demande introuvable.");
  const r = await one<{ sku: string }>("UPDATE ecom.stock_alerts SET contacted_at = now() WHERE store_id = $1 AND id = $2 RETURNING sku", [store.id, id]);
  if (!r) return fail("Demande introuvable.");
  await audit(staff, store.id, "Client prévenu du retour en stock", r.sku);
  revalidatePath(`/b/${store.slug}/paniers`);
  return { ok: true };
}

/* ───────────── Import de produits ───────────── */

export type ImportReport = { ok: true; done: boolean; created: number; updated: number; variants: number; errors: string[]; sample: { name: string; variants: number; price: number; known: boolean }[] } | { ok: false; error: string };

/** Lit un fichier CSV ou Excel. Sans `confirm`, rien n'est écrit : le commerçant voit d'abord ce qui va se passer. */
export async function importProducts(storeSlug: string, f: FormData): Promise<ImportReport> {
  const { staff, store } = await storeCtx(storeSlug, "catalog.update"), file = f.get("file"), confirm = f.get("confirm") === "1";
  if (!(file instanceof File) || !file.size) return fail("Choisissez un fichier.");
  if (file.size > 5 * 1024 * 1024) return fail("Fichier trop lourd (5 Mo au maximum).");
  let rows: string[][];
  try { rows = readSheet(Buffer.from(await file.arrayBuffer())); } catch { return fail("Fichier illisible : enregistrez-le en .xlsx ou en .csv (2 000 lignes au plus)."); }
  const { products, errors } = readProducts(rows);
  const [cats, known] = await Promise.all([
    q<{ path: string; name: string }>("SELECT path, name FROM ecom.categories WHERE store_id = $1 ORDER BY position", [store.id]),
    q<{ sku: string; product_id: string }>("SELECT sku, product_id FROM ecom.variants WHERE store_id = $1", [store.id]),
  ]);
  if (!cats.length) return fail("Créez d'abord une catégorie.");
  const owner = new Map(known.map((v) => [v.sku, v.product_id]));
  const plan = products.map((p) => {
    const ids = [...new Set(p.variants.flatMap((v) => owner.get(v.sku) ?? []))], cat = p.category ? cats.find((c) => fold(c.name) === fold(p.category) || c.path === p.category) : cats[0];
    if (ids.length > 1) errors.push(`« ${p.name} » : ses références appartiennent à plusieurs produits.`);
    if (!cat && !ids.length) errors.push(`« ${p.name} » : catégorie « ${p.category.slice(0, 60)} » inconnue.`);
    return { ...p, id: ids[0], cat: cat?.path ?? cats[0]!.path };
  });
  const report = { created: plan.filter((p) => !p.id).length, updated: plan.filter((p) => p.id).length, variants: plan.reduce((n, p) => n + p.variants.length, 0), errors: errors.slice(0, 30), sample: plan.slice(0, 10).map((p) => ({ name: p.name, variants: p.variants.length, price: p.variants[0]!.price, known: !!p.id })) };
  // Une seule erreur bloque tout : jamais un import à moitié fait.
  if (!confirm || errors.length || !plan.length) return { ok: true, done: false, ...report };
  await tx(async (t) => {
    await t.q("SELECT pg_advisory_xact_lock(hashtext($1))", [`import:${store.id}`]);
    for (const p of plan) {
      let id = p.id;
      if (!id) {
        const base = slugify(p.name).slice(0, 50) || "produit", taken = new Set((await t.q<{ slug: string }>("SELECT slug FROM ecom.products WHERE store_id = $1 AND starts_with(slug, $2)", [store.id, base])).map((r) => r.slug));
        let slug = base.length < 2 ? `${base}-1` : base; for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
        id = (await t.one<{ id: string }>("INSERT INTO ecom.products (store_id, name, slug, short, status, category_path, seo_title, seo_description, position) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,(SELECT coalesce(max(position),0)+1 FROM ecom.products WHERE store_id=$1)) RETURNING id",
          [store.id, p.name, slug, p.short, p.active ? "active" : "draft", p.cat, p.name.slice(0, 70), p.short.slice(0, 170)]))!.id;
      }
      for (const v of p.variants) {
        if (owner.has(v.sku)) await t.q("UPDATE ecom.variants SET price = $3, compare_at = $4 WHERE store_id = $1 AND sku = $2", [store.id, v.sku, v.price, v.compareAt]);
        else await t.q("INSERT INTO ecom.variants (store_id, product_id, title, sku, price, compare_at, position) VALUES ($1,$2,$3,$4,$5,$6,(SELECT coalesce(max(position),0)+1 FROM ecom.variants WHERE product_id = $2))", [store.id, id, v.title, v.sku, v.price, v.compareAt]);
      }
    }
  });
  await audit(staff, store.id, "Produits importés", file.name.slice(0, 80), { créés: report.created, mis_à_jour: report.updated });
  refreshStore(store.slug);
  return { ok: true, done: true, ...report };
}
