"use server";
// Console : prestataires de paiement, erreurs, entretien, équipe et droits.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isArea } from "@/lib/access";
import { one, q, tx } from "@/lib/db";
import { env } from "@/lib/env";
import { COUNTRIES } from "@/lib/payment";
import { randomToken, sha256 } from "@/lib/security";
import { ALERTS, CODE } from "@/lib/telegram";
import { audit, isOwner, requireOwner, requirePermission, type Staff } from "@/server/auth";
import { probeProviders, reconcilePending } from "@/server/payments";
import { isProvider, PROVIDERS, type Provider } from "@/server/providers";
import { alertTeam, getChats, leave, lookForChat, newCode, sendTo } from "@/server/telegram";
import type { ActionResult } from "./manage";

const fail = (error: string): ActionResult => ({ ok: false, error });
const refresh = () => revalidatePath("/", "layout");

/** Réglage de la plateforme : gardé au journal et annoncé sur Telegram. */
async function record(staff: Staff, action: string, target: string, data: Record<string, unknown> = {}) {
  await audit(staff, null, action, target, data);
  await alertTeam(ALERTS.admin(action, target, staff.name));
}

function provider(id: string): Provider {
  if (typeof id !== "string" || !isProvider(id)) throw new Error("Prestataire inconnu");
  return PROVIDERS[id];
}

/** Ordre d'essai des prestataires : le premier de la liste reçoit les paiements, les suivants prennent le relais. */
export async function orderProviders(ids: string[]): Promise<ActionResult> {
  const staff = await requirePermission("console.manage");
  const list = z.array(z.string()).max(10).parse(ids).map((id) => provider(id).id);
  if (new Set(list).size !== Object.keys(PROVIDERS).length) return fail("Ordre incomplet. Rechargez la page.");
  await q("UPDATE ecom.payment_providers p SET position = x.n, updated_at = now() FROM unnest($1::text[]) WITH ORDINALITY x(id, n) WHERE p.id = x.id", [list]);
  await record(staff, "Ordre des prestataires de paiement", list.join(", "));
  refresh();
  return { ok: true, message: "Ordre enregistré." };
}

const ProviderIn = z.object({ enabled: z.boolean(), countries: z.array(z.string().refine((c) => Object.hasOwn(COUNTRIES, c))).max(40) }).strict();
export async function saveProvider(id: string, input: z.input<typeof ProviderIn>): Promise<ActionResult> {
  const staff = await requirePermission("console.manage");
  const p = provider(id), d = ProviderIn.safeParse(input);
  if (!d.success) return fail("Pays invalide.");
  const countries = d.data.countries.filter((c) => p.countries.includes(c));
  if (!countries.length) return fail("Gardez au moins un pays, ou désactivez ce prestataire.");
  // Tous les pays cochés : liste vide en base, pour suivre la couverture du prestataire si elle s'étend.
  await q("UPDATE ecom.payment_providers SET enabled = $2, countries = $3, updated_at = now() WHERE id = $1", [p.id, d.data.enabled, countries.length === p.countries.length ? [] : countries]);
  await record(staff, d.data.enabled ? "Prestataire réglé" : "Prestataire désactivé", p.label, { countries });
  refresh();
  return { ok: true, message: "Enregistré." };
}

export async function testProvider(id: string): Promise<ActionResult> {
  await requirePermission("console.manage");
  const p = provider(id);
  if (!p.configured()) return fail("Clés absentes.");
  await probeProviders(p.id);
  const r = await one<{ failures: number; last_error: string }>("SELECT failures, last_error FROM ecom.payment_providers WHERE id = $1", [p.id]);
  refresh();
  return r?.failures ? fail(r.last_error) : { ok: true, message: `${p.label} répond.` };
}

/** Relance tout de suite les contrôles et la relecture des paiements en attente. */
export async function runMaintenance(): Promise<ActionResult> {
  await requirePermission("console.manage");
  await Promise.all([probeProviders(), reconcilePending()]);
  await q("INSERT INTO ecom.system_state (key) VALUES ('entretien') ON CONFLICT (key) DO UPDATE SET at = now()");
  refresh();
  return { ok: true, message: "Contrôles terminés." };
}

/** Classe une erreur ; elle se rouvre seule si elle se reproduit. Sans empreinte : toutes. */
export async function resolveErrors(fingerprint: string | null): Promise<void> {
  const staff = await requirePermission("console.manage");
  await q("UPDATE ecom.app_errors SET resolved_at = now() WHERE resolved_at IS NULL AND ($1::text IS NULL OR fingerprint = $1)", [z.string().max(64).nullable().parse(fingerprint)]);
  await audit(staff, null, fingerprint ? "Erreur classée" : "Toutes les erreurs classées", fingerprint ?? "");
  refresh();
}

/* ───────────── Telegram ───────────── */

export type LinkResult = { state: "waiting" } | { state: "linked"; name: string; code: string } | { state: "confirm"; id: string; name: string; by: string } | { state: "error"; error: string };
const LinkIn = z.object({ type: z.enum(["private", "group", "channel"]), code: z.string().regex(CODE), confirm: z.string().regex(/^-?\d{1,20}$/).optional() }).strict();
/** Appelée toutes les 2 secondes après le clic, jusqu'à ce que Telegram ait signalé la conversation. */
export async function linkTelegram(input: z.input<typeof LinkIn>): Promise<LinkResult> {
  const staff = await requirePermission("console.manage"), d = LinkIn.parse(input);
  const { found: f, error } = await lookForChat(d.type, d.code);
  if (error) return { state: "error", error };
  if (!f) return { state: "waiting" };
  if (!f.sure && d.confirm !== f.id) return { state: "confirm", id: f.id, name: f.name, by: f.byName };
  await q("INSERT INTO ecom.telegram_chats (id, name, type, linked_by) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, linked_by = EXCLUDED.linked_by, error = ''", [f.id, f.name, f.type, f.by]);
  await audit(staff, null, "Telegram connecté", f.name);
  await sendTo({ ...f, linked_by: f.by, error: "" }, ALERTS.linked());
  refresh();
  return { state: "linked", name: f.name, code: newCode() };
}

const chatOf = async (id: string) => (await getChats()).find((c) => c.id === id);
export async function testTelegram(id: string): Promise<ActionResult> {
  await requirePermission("console.manage");
  const chat = await chatOf(id);
  if (!chat) return fail("Conversation introuvable.");
  const error = await sendTo(chat, ALERTS.test());
  refresh();
  return error ? fail(error) : { ok: true, message: "Envoyé." };
}

export async function unlinkTelegram(id: string): Promise<ActionResult> {
  const staff = await requirePermission("console.manage"), chat = await chatOf(id);
  if (!chat) return fail("Conversation introuvable.");
  await q("DELETE FROM ecom.telegram_chats WHERE id = $1", [chat.id]);
  await leave(chat);
  await record(staff, "Telegram déconnecté", chat.name);
  refresh();
  return { ok: true, message: "Retiré." };
}

/* ───────────── Équipe : le propriétaire seul ───────────── */

const Rights = z.object({ areas: z.array(z.string().refine(isArea)).max(10), all: z.boolean(), stores: z.array(z.uuid()).max(200) }).strict();
const rights = (f: FormData) => {
  const d = Rights.safeParse({ areas: f.getAll("areas"), all: f.get("scope") !== "some", stores: f.getAll("stores") });
  return !d.success || !d.data.areas.length || (!d.data.all && !d.data.stores.length) ? null : { areas: d.data.areas, stores: d.data.all ? null : d.data.stores };
};

export type InviteResult = { ok: true; link: string; email: string } | { ok: false; error: string };
export async function inviteStaff(_: InviteResult | undefined, f: FormData): Promise<InviteResult> {
  const staff = await requireOwner();
  const email = z.email().max(200).safeParse(String(f.get("email") ?? "").trim().toLowerCase()), r = rights(f);
  if (!email.success) return { ok: false, error: "Adresse email invalide." };
  if (!r) return { ok: false, error: "Choisissez au moins un droit, et une boutique si l'accès est limité." };
  if (isOwner(email.data) || (await one("SELECT 1 FROM ecom.staff WHERE email = $1 AND active", [email.data]))) return { ok: false, error: "Cette personne a déjà un accès." };
  const token = randomToken(32);
  await tx(async (t) => {
    await t.q("DELETE FROM ecom.staff_invites WHERE email = $1 AND used_at IS NULL", [email.data]);
    await t.q("INSERT INTO ecom.staff_invites (token_hash, email, invited_by, areas, store_ids, expires_at) VALUES ($1,$2,$3,$4,$5, now() + interval '7 days')", [sha256(token), email.data, staff.id, r.areas, r.stores]);
  });
  await record(staff, "Invitation créée", email.data, { areas: r.areas });
  refresh();
  return { ok: true, email: email.data, link: `${env().APP_URL.replace(/\/$/, "")}/inscription?invitation=${token}` };
}

export async function cancelInvite(hash: string): Promise<void> {
  const staff = await requireOwner();
  const r = await one<{ email: string }>("DELETE FROM ecom.staff_invites WHERE token_hash = $1 AND used_at IS NULL RETURNING email", [z.string().length(64).parse(hash)]);
  if (r) await record(staff, "Invitation annulée", r.email);
  refresh();
}

export async function saveMember(id: string, _: ActionResult | undefined, f: FormData): Promise<ActionResult> {
  const staff = await requireOwner();
  const m = await one<{ email: string }>("SELECT email FROM ecom.staff WHERE id = $1", [z.uuid().parse(id)]);
  if (!m) return fail("Membre introuvable.");
  if (isOwner(m.email)) return fail("Les droits du propriétaire ne se modifient pas ici.");
  const active = f.get("active") === "on", r = rights(f);
  if (active && !r) return fail("Choisissez au moins un droit, et une boutique si l'accès est limité.");
  if (r) await q("UPDATE ecom.staff SET active = $2, areas = $3, store_ids = $4 WHERE id = $1", [id, active, r.areas, r.stores]);
  else await q("UPDATE ecom.staff SET active = $2 WHERE id = $1", [id, active]);
  await record(staff, active ? "Droits modifiés" : "Accès désactivé", m.email, { areas: r?.areas ?? [] });
  refresh();
  return { ok: true, message: active ? "Droits enregistrés." : "Accès désactivé immédiatement." };
}
