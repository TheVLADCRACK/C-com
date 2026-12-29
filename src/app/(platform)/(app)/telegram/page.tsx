import { TelegramLink, TelegramRemove } from "@/components/platform/telegram-link";
import { ActionButton } from "@/components/platform/action-button";
import { testTelegram } from "@/server/actions/console";
import { requireArea } from "@/server/auth";
import { botState, getChats, newCode } from "@/server/telegram";

export const metadata = { title: "Alertes Telegram" };

const TYPE = { private: "Compte", group: "Groupe", channel: "Canal" } as const;
const SENT: [string, string][] = [
  ["Paiements", "Prestataire en panne ou rétabli, client qui n'a pas pu payer, commande payée deux fois, montant inattendu, signature refusée."],
  ["Services", "Base de données, connexion de l'équipe, images, tâches de fond arrêtées : la panne, puis le retour."],
  ["Erreurs", "Chaque nouvelle erreur, celles qui se répètent, celles qui reviennent."],
  ["Accès", "Nouvelle inscription, invitation, droits modifiés, essais de connexion suspects."],
  ["Plateforme", "Boutique créée, mise en ligne ou retirée, réglage d'un prestataire."],
];

export default async function Telegram() {
  await requireArea("console");
  const [bot, chats] = await Promise.all([botState(), getChats()]);
  return (
    <>
      <div className="nx-head"><div><h1>Alertes Telegram</h1><p>L&apos;état de la plateforme, envoyé à votre équipe. Les commandes des boutiques n&apos;y sont pas envoyées.</p></div></div>
      <section className="nx-panel">
        <header><span className="nx-label">Connecter</span><span className={`nx-pill ${bot.name ? "ok" : bot.token ? "bad" : "off"}`}>{bot.name ? `@${bot.name}` : bot.token ? "Jeton refusé" : "Jeton absent"}</span></header>
        <div className="nx-card nx-grid">
          {bot.name ? <TelegramLink bot={bot.name} newCode={newCode()} />
            : bot.token ? <p role="alert">{bot.error || "Telegram n'a pas donné le nom du bot. Rechargez la page."}</p>
            : <p>Créez un bot avec @BotFather sur Telegram, copiez son jeton dans la variable <code>TELEGRAM_BOT_TOKEN</code> de l&apos;hébergeur, puis redéployez.</p>}
        </div>
      </section>
      <section className="nx-panel">
        <header><span className="nx-label">Reçoivent les alertes</span>{chats.length > 0 && <span className="nx-pill off">{chats.length}</span>}</header>
        {chats.map((c) => (
          <div className="nx-err" key={c.id}>
            <div><p>{c.name}</p><small>{TYPE[c.type]}{c.error && <span style={{ color: "var(--nx-red)" }}> · Dernier envoi refusé : {c.error}</span>}</small></div>
            <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              {bot.name && <ActionButton action={testTelegram.bind(null, c.id)} icon="bell" small>Essayer</ActionButton>}
              <TelegramRemove id={c.id} name={c.name} />
            </span>
          </div>
        ))}
        {!chats.length && <div className="nx-empty"><strong>Rien de connecté.</strong><p>Tant qu&apos;aucune conversation n&apos;est connectée, aucune alerte ne part.</p></div>}
      </section>
      <section className="nx-panel">
        <header><span className="nx-label">Ce qui est envoyé</span></header>
        <div className="nx-card"><dl className="nx-dl">{SENT.map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>
      </section>
    </>
  );
}
