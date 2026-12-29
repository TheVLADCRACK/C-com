import { z } from "zod";

/* Alertes de la plateforme sur Telegram : reconnaître la conversation à connecter, et écrire les messages. Sans accès réseau ni base. */

export type ChatType = "private" | "group" | "channel";
export type Chat = { id: string; name: string; type: ChatType };
/** `by` : compte Telegram à l'origine de la connexion. `sure` : faux si rien ne prouve que c'est quelqu'un de l'équipe. */
export type Found = Chat & { by: string; byName: string; sure: boolean };

/** Heure d'ouverture de la page (secondes, base 36), puis une partie impossible à deviner. */
export const CODE = /^[0-9a-z]{6,8}-[a-f0-9]{32}$/;
const since = (code: string) => parseInt(code.split("-")[0]!, 36);

const who = z.object({ id: z.number(), first_name: z.string().default(""), last_name: z.string().default("") });
const chat = z.object({ id: z.number(), type: z.enum(["private", "group", "supergroup", "channel"]), title: z.string().default(""), first_name: z.string().default(""), last_name: z.string().default("") });
const Update = z.object({
  message: z.object({ text: z.string(), chat, from: who.optional() }).optional().catch(undefined),
  my_chat_member: z.object({ date: z.number(), chat, from: who, new_chat_member: z.object({ status: z.string(), can_post_messages: z.boolean().optional() }) }).optional().catch(undefined),
});
const full = (x: { first_name: string; last_name: string }) => `${x.first_name} ${x.last_name}`.trim().slice(0, 100);

/**
 * Conversation que l'on vient de connecter, parmi les messages reçus par le bot.
 * Compte et groupe : Telegram envoie lui-même « /start <code> » à l'ouverture du lien. Canal : aucun code ne peut passer, mais Telegram
 * signale l'ajout du bot ; n'importe qui pouvant l'ajouter chez soi, il n'est sûr que si l'auteur a déjà connecté une conversation.
 */
export function findChat(updates: unknown[], type: ChatType, code: string, known: { ids: string[]; people: string[] }): Found | null {
  if (!CODE.test(code)) return null;
  for (const raw of [...updates].reverse()) {
    const u = Update.safeParse(raw).data;
    if (type === "channel") {
      const m = u?.my_chat_member, id = String(m?.chat.id);
      if (!m || m.chat.type !== "channel" || m.date < since(code) || m.new_chat_member.status !== "administrator" || m.new_chat_member.can_post_messages === false || known.ids.includes(id)) continue;
      return { id, name: m.chat.title.slice(0, 100), type, by: String(m.from.id), byName: full(m.from), sure: known.people.includes(String(m.from.id)) };
    }
    const m = u?.message;
    if (!m || /^\/start(?:@\w+)? (\S+)$/.exec(m.text)?.[1] !== code) continue;
    const kind = m.chat.type === "supergroup" ? "group" : m.chat.type;
    return { id: String(m.chat.id), name: (m.chat.title || full(m.chat) || "Telegram").slice(0, 100), type: kind, by: String(m.from?.id ?? ""), byName: m.from ? full(m.from) : "", sure: true };
  }
  return null;
}

/* ───────────── Textes ───────────── */

/** Ce qui se passe, le détail utile (où, cause, conséquence), quoi faire, et la page de la console. */
export type Alert = { level: "panne" | "attention" | "retour" | "info"; title: string; lines?: string[]; todo?: string; path: string };
const ICON = { panne: "🔴", attention: "🟠", retour: "🟢", info: "🔵" } as const;
const stamp = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Douala" });

/** Texte brut : un nom de boutique ne peut rien mettre en forme ni masquer un lien. */
export const formatAlert = (a: Alert, at: Date) =>
  [`${ICON[a.level]} ${a.title}`, a.lines?.filter(Boolean).join("\n"), a.todo && `À faire : ${a.todo}`, `C-com · ${stamp.format(at)}, heure de Douala`].filter(Boolean).join("\n\n").slice(0, 3500);

/** « awa@exemple.com » → « a…@exemple.com » : assez pour reconnaître un membre, pas pour diffuser son adresse. */
export const maskEmails = (s: string) => s.replace(/([\w.+-])[\w.+-]*@([\w-]+\.[\w.-]+)/g, "$1…@$2");
const duration = (min: number) => (min < 120 ? `${min} min` : min < 2880 ? `${Math.round(min / 60)} h` : `${Math.round(min / 1440)} jours`);

/** Toutes les alertes. Catalogue : docs/TELEGRAM.md. Jamais de nom, de téléphone ni d'adresse d'un client. */
export const ALERTS = {
  providerDown: (label: string, cause: string, others: string[]): Alert => ({
    level: "panne", title: others.length ? `${label} est en panne` : "Plus aucun paiement en ligne",
    lines: [others.length ? "" : `Dernier prestataire tombé : ${label}.`, `Cause : ${cause}`, others.length ? `Les paiements passent par ${others.join(", puis ")}.` : "Les clients ne peuvent plus que payer à la livraison.", "Il est essayé de nouveau tout seul."],
    todo: /clés/.test(cause) ? `vérifiez le compte ${label} et ses clés chez l'hébergeur.` : `si cela dure plus d'une heure, contactez ${label}.`, path: "/paiements",
  }),
  providerUp: (label: string): Alert => ({ level: "retour", title: `${label} fonctionne de nouveau`, lines: ["Il reprend sa place dans l'ordre des prestataires."], path: "/paiements" }),
  cannotPay: (store: string, method: string, country: string): Alert => ({ level: "panne", title: "Un client n'a pas pu payer en ligne", lines: [`Boutique : ${store}`, `Moyen : ${method}, ${country}`, "Tous les prestataires essayés ont échoué. Sa commande reste à payer à la livraison."], todo: "regardez l'erreur de chaque prestataire.", path: "/paiements" }),
  paidTwice: (store: string, number: string, amount: string): Alert => ({ level: "attention", title: "Commande payée deux fois", lines: [`${store}, commande ${number}`, `Second paiement : ${amount}`], todo: "remboursez le second paiement chez le prestataire.", path: "/paiements" }),
  wrongAmount: (label: string, detail: string): Alert => ({ level: "attention", title: `Montant inattendu chez ${label}`, lines: [detail, "La commande n'est pas marquée payée."], todo: `comparez avec le tableau de bord ${label}.`, path: "/paiements" }),
  webhookRefused: (label: string): Alert => ({ level: "attention", title: `Messages de ${label} refusés`, lines: ["Leur signature est fausse : secret mal copié, ou quelqu'un imite ce prestataire.", "Les paiements restent vérifiés en direct, mais plus lentement."], todo: `comparez le secret de webhook avec celui de ${label}.`, path: "/paiements" }),
  serviceDown: (label: string, cause: string, effect: string): Alert => ({ level: "panne", title: `${label} : en panne`, lines: [`Cause : ${cause}`, effect], todo: "vérifiez l'état de Neon sur neonstatus.com.", path: "/surveillance" }),
  serviceUp: (label: string): Alert => ({ level: "retour", title: `${label} : de nouveau en service`, path: "/surveillance" }),
  tasksStopped: (minutes: number): Alert => ({ level: "attention", title: "Les tâches de fond ne passaient plus", lines: [`Aucun passage pendant ${duration(minutes)}. Elles viennent de reprendre.`, "Pendant ce temps, aucune panne n'était surveillée et les paiements en attente n'étaient pas relus."], todo: "vérifiez que /api/cron est appelé toutes les 5 minutes.", path: "/surveillance" }),
  error: (source: string, message: string, path: string, count: number, reopened: boolean): Alert => ({ level: "attention", title: reopened ? "Une erreur classée est revenue" : count > 1 ? `Erreur répétée ${count} fois` : "Nouvelle erreur", lines: [message, `Origine : ${source}${path && `, ${path}`}`], path: "/surveillance" }),
  member: (name: string, action: string): Alert => ({ level: "info", title: "Nouvelle inscription", lines: [`${name} a rejoint l'équipe.`, action], todo: "si vous ne reconnaissez pas cette personne, désactivez son accès.", path: "/equipe" }),
  attack: (what: string): Alert => ({ level: "attention", title: "Essais d'accès suspects", lines: [what], todo: "si ce n'est pas un membre qui a oublié son mot de passe, surveillez le journal.", path: "/journal" }),
  store: (name: string, what: string, by: string): Alert => ({ level: "info", title: `Boutique ${name} : ${what}`, lines: [`Par ${by}`], path: "/boutiques" }),
  admin: (action: string, target: string, by: string): Alert => ({ level: "info", title: action, lines: [maskEmails(target), `Par ${by}`], path: "/journal" }),
  linked: (): Alert => ({ level: "retour", title: "Telegram est connecté", lines: ["Les alertes de la plateforme arriveront ici : paiements, pannes, erreurs, inscriptions.", "Les commandes des boutiques n'y sont pas envoyées."], path: "/telegram" }),
  test: (): Alert => ({ level: "info", title: "Message d'essai", lines: ["Tout fonctionne : rien n'est en panne."], path: "/telegram" }),
};
