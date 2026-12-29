"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Icon, type IconName } from "@/components/ui/icons";
import type { ChatType } from "@/lib/telegram";
import { type LinkResult, linkTelegram, unlinkTelegram } from "@/server/actions/console";

const TARGETS: { type: ChatType; label: string; icon: IconName; link: (code: string) => string; step: string }[] = [
  { type: "private", label: "Mon compte", icon: "user", link: (c) => `start=${c}`, step: "Dans Telegram, touchez « Démarrer »." },
  { type: "group", label: "Un groupe", icon: "users", link: (c) => `startgroup=${c}`, step: "Dans Telegram, choisissez le groupe." },
  { type: "channel", label: "Un canal", icon: "globe", link: () => "startchannel&admin=post_messages", step: "Dans Telegram, choisissez le canal et validez l'ajout du bot." },
];
const WAIT = 3 * 60_000;

/** Un clic ouvre Telegram sur le bon choix ; la page attend que Telegram signale la conversation. */
export function TelegramLink({ bot, newCode }: { bot: string; newCode: string }) {
  const router = useRouter(), [code, setCode] = useState(newCode), [wait, setWait] = useState<{ type: ChatType; until: number } | null>(null), [res, setRes] = useState<LinkResult | null>(null), [busy, start] = useTransition();
  const done = (r: LinkResult) => { setWait(null); setRes(r); if (r.state === "linked") { setCode(r.code); router.refresh(); } };
  useEffect(() => {
    if (!wait) return;
    let stop = false, timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      const r = await linkTelegram({ type: wait.type, code }).catch((): LinkResult => ({ state: "waiting" })); // coupure passagère : on continue
      if (stop) return;
      if (r.state !== "waiting") return done(r);
      if (Date.now() > wait.until) return done({ state: "error", error: wait.type === "channel" ? "Telegram n'a rien signalé. Si le bot est déjà dans ce canal, retirez-le du canal puis recommencez." : "Telegram n'a rien signalé. Recommencez." });
      timer = setTimeout(look, 2000);
    };
    timer = setTimeout(look, 2000);
    return () => { stop = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wait, code]);
  return (
    <>
      <p style={{ color: "var(--nx-muted)" }}>Un clic par conversation. Vous pouvez en connecter autant que vous voulez.</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {TARGETS.map((t) => <a key={t.type} className="nx-btn" href={`https://t.me/${bot}?${t.link(code)}`} target="_blank" rel="noopener noreferrer" onClick={() => { setRes(null); setWait({ type: t.type, until: Date.now() + WAIT }); }}><Icon name={t.icon} size={16} /> {t.label}</a>)}
      </div>
      <div role="status">
        {wait && <p>{TARGETS.find((t) => t.type === wait.type)!.step} La connexion se fait toute seule. <button type="button" className="nx-btn sm ghost" onClick={() => setWait(null)}>Arrêter</button></p>}
        {res?.state === "linked" && <p style={{ color: "var(--nx-green)" }}>{res.name} est connecté. Un message vient d&apos;y être envoyé.</p>}
        {res?.state === "error" && <p style={{ color: "var(--nx-red)" }}>{res.error}</p>}
        {res?.state === "confirm" && <p>Canal trouvé : <strong>{res.name}</strong>, ajouté par {res.by || "un compte sans nom"}. <button type="button" className="nx-btn dark sm" disabled={busy} onClick={() => { const confirm = res.id; start(async () => done(await linkTelegram({ type: "channel", code, confirm }).catch((): LinkResult => ({ state: "error", error: "Connexion interrompue. Réessayez." })))); }}>C&apos;est bien le mien</button></p>}
      </div>
    </>
  );
}

export function TelegramRemove({ id, name }: { id: string; name: string }) {
  const router = useRouter(), [busy, start] = useTransition(), [err, setErr] = useState("");
  return <>
    <button type="button" className="nx-btn sm danger" disabled={busy} onClick={() => { if (confirm(`Ne plus envoyer les alertes à « ${name} » ?`)) start(async () => { const r = await unlinkTelegram(id).catch(() => ({ ok: false as const, error: "Action impossible. Réessayez." })); setErr(r.ok ? "" : r.error); router.refresh(); }); }}>Retirer</button>
    {err && <small role="alert" style={{ color: "var(--nx-red)" }}>{err}</small>}
  </>;
}
