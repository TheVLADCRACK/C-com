import "server-only";
import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { q } from "@/lib/db";
import { env } from "@/lib/env";
import { rateLimit } from "@/lib/security";
import { type Alert, ALERTS, type Chat, type ChatType, findChat, formatAlert, type Found } from "@/lib/telegram";

/* Bot Telegram de la plateforme. Rien ici n'appelle logError : une alerte en échec ne doit pas en créer une autre. */

type Reply = { ok: true; result: unknown } | { ok: false; code: number; error: string; movedTo?: string };
const Refusal = z.object({ description: z.string().default(""), parameters: z.object({ migrate_to_chat_id: z.number().optional() }).default({}) });

async function bot(method: string, body: object = {}): Promise<Reply> {
  try {
    const r = await fetch(`https://api.telegram.org/bot${env().TELEGRAM_BOT_TOKEN}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(5000), cache: "no-store" });
    const data: unknown = await r.json().catch(() => null);
    if (r.ok) return { ok: true, result: (data as { result?: unknown } | null)?.result };
    const d = Refusal.safeParse(data).data, moved = d?.parameters.migrate_to_chat_id;
    return { ok: false, code: r.status, error: (d?.description || `Refus ${r.status}`).slice(0, 200), ...(moved && { movedTo: String(moved) }) };
  } catch { return { ok: false, code: 0, error: "Telegram ne répond pas" }; } // l'erreur d'origine contient l'adresse, donc le jeton
}

export type LinkedChat = Chat & { linked_by: string; error: string };
export const getChats = () => q<LinkedChat>("SELECT id, name, type, linked_by, error FROM ecom.telegram_chats ORDER BY created_at");
// shortcut: copie en mémoire, relue par l'entretien : sans elle, « Base de données en panne » ne partirait pas. Suffit sur un serveur qui reste allumé (Hostinger).
// Sur globalThis : Next charge ce module une fois par point d'entrée, et la panne est vue ailleurs que l'entretien.
const memory = ((globalThis as { telegramMemory?: { chats: LinkedChat[]; downSince: number; alertAt: number } }).telegramMemory ??= { chats: [], downSince: 0, alertAt: 0 });
export const rememberChats = async () => { memory.chats = await getChats(); };

async function send(chat: LinkedChat, a: Alert): Promise<string> {
  const base = env().APP_URL.replace(/\/$/, "");
  const post = (id: string) => bot("sendMessage", { chat_id: id, text: formatAlert(a, new Date()), link_preview_options: { is_disabled: true }, disable_notification: a.level === "info",
    ...(base.startsWith("https://") && { reply_markup: { inline_keyboard: [[{ text: "Ouvrir la console", url: base + a.path }]] } }) });
  let r = await post(chat.id);
  // Groupe agrandi par Telegram : il change d'identifiant.
  if (!r.ok && r.movedTo) { await q("UPDATE ecom.telegram_chats SET id = $2 WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM ecom.telegram_chats WHERE id = $2)", [chat.id, r.movedTo]).catch(() => {}); chat = { ...chat, id: r.movedTo }; r = await post(chat.id); }
  const error = r.ok ? "" : r.error;
  if (error) console.error(`[telegram] ${error}`);
  if (error !== chat.error) await q("UPDATE ecom.telegram_chats SET error = $2 WHERE id = $1", [chat.id, error]).catch(() => {});
  return error;
}

type Once = { key: string; seconds: number; max?: number };
async function deliver(a: Alert, once?: Once) {
  try {
    const chats = await getChats().catch(() => memory.chats);
    // Base injoignable : la limite ne peut plus être tenue ici, et c'est justement ce qu'il faut signaler.
    if (!chats.length || (once && !(await rateLimit(`telegram:${once.key}`, once.max ?? 1, once.seconds).catch(() => true)))) return;
    await Promise.all(chats.map((c) => send(c, a)));
  } catch (e) { console.error(`[telegram] envoi impossible : ${e instanceof Error ? e.name : ""}`); }
}

/** Envoie une alerte de la plateforme, après la réponse au visiteur. Ne lève jamais. `once` : la même ne repart pas pendant ce délai. */
export async function alertTeam(a: Alert, once?: Once): Promise<void> {
  if (!env().TELEGRAM_BOT_TOKEN) return;
  try { after(() => deliver(a, once)); } catch { await deliver(a, once); } // hors d'une requête : envoi direct
}

// shortcut: état gardé en mémoire, car la base ne peut rien noter pendant sa panne ; avec plusieurs instances, chacune peut prévenir une fois.
/** Une écriture vient d'échouer : la base est essayée une dernière fois avant de prévenir, au plus toutes les 30 minutes. */
export async function databaseFailed() {
  if (!env().TELEGRAM_BOT_TOKEN || Date.now() - memory.alertAt < 30 * 60_000) return;
  if (await q("SELECT 1").then(() => true, () => false)) return;
  memory.alertAt = Date.now(); memory.downSince ||= Date.now();
  await alertTeam(ALERTS.serviceDown("Base de données", "elle ne répond plus.", "Les boutiques affichent leur dernière version connue. Aucune commande ne peut être enregistrée."));
}
export async function databaseBack() {
  if (!memory.downSince) return;
  memory.downSince = memory.alertAt = 0;
  await alertTeam(ALERTS.serviceUp("Base de données"));
}

/* ───────────── Connexion depuis la console ───────────── */

export const newCode = () => `${Math.floor(Date.now() / 1000).toString(36)}-${randomBytes(16).toString("hex")}`;

/** Nom du bot, si Telegram accepte son jeton. */
export async function botState(): Promise<{ token: boolean; name: string | null; error: string }> {
  if (!env().TELEGRAM_BOT_TOKEN) return { token: false, name: null, error: "" };
  const r = await bot("getMe");
  if (!r.ok) return { token: true, name: null, error: r.code === 401 || r.code === 404 ? "Telegram refuse ce jeton. Recopiez-le depuis @BotFather." : r.error };
  return { token: true, name: z.object({ username: z.string() }).safeParse(r.result).data?.username ?? null, error: "" };
}

/** Conversation connectée à l'instant avec ce code, ou une explication si Telegram ne peut pas répondre. */
export async function lookForChat(type: ChatType, code: string): Promise<{ found: Found | null; error?: string }> {
  const [r, chats] = await Promise.all([bot("getUpdates", { offset: -100, allowed_updates: ["message", "my_chat_member"] }), getChats()]);
  if (!r.ok) return { found: null, ...(r.code === 409 && { error: "Ce bot sert déjà à une autre application. Créez un bot réservé à C-com avec @BotFather." }) };
  return { found: Array.isArray(r.result) ? findChat(r.result, type, code, { ids: chats.map((c) => c.id), people: chats.map((c) => c.linked_by).filter(Boolean) }) : null };
}

export const sendTo = (chat: LinkedChat, a: Alert) => send(chat, a);
/** Le bot quitte le groupe ou le canal : le reconnecter plus tard redevient un seul clic. */
export const leave = (chat: Chat) => (chat.type === "private" ? Promise.resolve() : bot("leaveChat", { chat_id: chat.id }).then(() => {}));
