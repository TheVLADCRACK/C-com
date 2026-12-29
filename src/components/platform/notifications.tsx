"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/ui/icons";
import { cashSound } from "@/lib/cash";
import { markNotificationsRead, type Note, pollNotifications, pushKey, removePush, savePush } from "@/server/actions/notifications";

const KIND: Record<Note["kind"], { label: string; icon: IconName }> = {
  order: { label: "Commande", icon: "orders" },
  payment: { label: "Paiement", icon: "cash" },
  cancel: { label: "Annulation", icon: "x" },
  cart: { label: "Panier abandonné", icon: "cart" },
  stock: { label: "Stock", icon: "box" },
  message: { label: "Message", icon: "inbox" },
};
const SOUND_KEY = "nx:sound";
const EVERY = 20_000;

let audio: AudioContext | undefined;
function play() {
  try {
    audio ??= new AudioContext();
    cashSound(audio, audio.currentTime + 0.02);
  } catch { /* son indisponible */ }
}

async function systemAlert(n: Note, silent: boolean) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted" || document.visibilityState === "visible") return;
  const reg = await navigator.serviceWorker?.getRegistration();
  const opts = { body: n.body, tag: `nx-${n.id}`, icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", data: { link: n.link }, silent }; // le son de caisse remplace celui du système
  if (reg) await reg.showNotification(n.title, opts);
  else new Notification(n.title, opts);
}

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : new Date(iso).toLocaleDateString("fr-FR");
};

/** Cloche de l'outil : sonde le serveur toutes les 20 s, joue le son de caisse et prévient aussi quand l'application est en arrière-plan. */
export function NotificationBell() {
  const [items, setItems] = useState<Note[]>([]);
  const [lastRead, setLastRead] = useState(0);
  const [open, setOpen] = useState(false);
  const [sound, setSound] = useState(true);
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");
  const top = useRef(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { setSound(localStorage.getItem(SOUND_KEY) !== "off"); } catch { /* stockage indisponible */ }
    setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
    let alive = true;
    let first = true;
    const tick = async () => {
      const r = await pollNotifications(top.current).catch(() => null);
      if (!alive || !r) return;
      setLastRead(r.lastRead);
      if (!r.items.length) { first = false; return; }
      top.current = Math.max(top.current, r.items[0]!.id);
      setItems((old) => [...r.items, ...old].slice(0, 50));
      if (first) { first = false; return; } // au chargement : pas de son pour l'historique
      let on = true;
      try { on = localStorage.getItem(SOUND_KEY) !== "off"; } catch { /* défaut : son actif */ }
      if (on) play(); // une seule fois, même pour plusieurs alertes
      r.items.slice(0, 3).forEach((n) => void systemAlert(n, on));
    };
    void tick();
    const timer = setInterval(tick, EVERY);
    const wake = () => { if (document.visibilityState === "visible") void tick(); };
    document.addEventListener("visibilitychange", wake);
    // Les navigateurs n'autorisent le son qu'après un geste : on prépare l'audio au premier toucher.
    const unlock = () => { try { audio ??= new AudioContext(); void audio.resume(); } catch { /* ignore */ } };
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => { alive = false; clearInterval(timer); document.removeEventListener("visibilitychange", wake); window.removeEventListener("pointerdown", unlock); };
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  const unread = items.filter((n) => n.id > lastRead).length;
  const toggle = () => {
    setOpen(!open);
    if (!open && items[0] && items[0].id > lastRead) { setLastRead(items[0].id); void markNotificationsRead(items[0].id).catch(() => {}); }
  };
  const flipSound = () => {
    const next = !sound;
    setSound(next);
    try { localStorage.setItem(SOUND_KEY, next ? "on" : "off"); } catch { /* ignore */ }
    if (next) play();
  };
  const [device, setDevice] = useState<"off" | "on" | "busy" | "install" | "none">("none"), [pushErr, setPushErr] = useState("");
  useEffect(() => {
    // iPhone : Apple n'autorise les alertes que pour une application ajoutée à l'écran d'accueil.
    const ios = /iPhone|iPad/.test(navigator.userAgent), home = matchMedia("(display-mode: standalone)").matches;
    if (ios && !home) return setDevice("install");
    if (!("PushManager" in window) || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.getRegistration().then((r) => r?.pushManager.getSubscription()).then((s) => setDevice(s ? "on" : "off")).catch(() => setDevice("off"));
  }, []);
  const flipPush = async () => {
    const was = device;
    setDevice("busy"); setPushErr("");
    try {
      const reg = await navigator.serviceWorker.ready, now = await reg.pushManager.getSubscription();
      if (was === "on") { if (now) { await removePush(now.endpoint); await now.unsubscribe(); } return setDevice("off"); }
      const p = await Notification.requestPermission();
      setPerm(p);
      if (p !== "granted") return setDevice("off");
      const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: await pushKey() }), k = s.toJSON().keys ?? {};
      if (!(await savePush({ endpoint: s.endpoint, p256dh: k.p256dh ?? "", auth: k.auth ?? "" })).ok) { await s.unsubscribe(); throw new Error(); }
      setDevice("on");
    } catch { setDevice(was); setPushErr("Activation impossible sur ce navigateur. Réessayez, ou essayez avec Chrome."); }
  };

  return (
    <div className="nx-notif" ref={box}>
      <button className="nx-iconbtn" aria-label={unread ? `Notifications : ${unread} non lues` : "Notifications"} aria-expanded={open} onClick={toggle}>
        <Icon name="bell" size={17} />
        {unread > 0 && <span className="nx-badge">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="nx-notif-pop" role="dialog" aria-label="Notifications">
          <header>
            <b>Notifications</b>
            <button className="nx-btn ghost" onClick={flipSound} aria-pressed={sound}>{sound ? "Son activé" : "Son coupé"}</button>
          </header>
          {device === "install" && <p className="muted" style={{ margin: "0 12px 8px", fontSize: 12.5 }}>Pour recevoir les alertes outil fermé sur iPhone : bouton Partager, « Sur l'écran d'accueil », puis ouvrez C-com depuis son icône.</p>}
          {device !== "none" && device !== "install" && perm !== "denied" && <button className="nx-btn" style={{ margin: "0 12px 8px" }} disabled={device === "busy"} onClick={flipPush}><Icon name="bell" size={15} /> {device === "busy" ? "Un instant…" : device === "on" ? "Désactiver sur cet appareil" : "Activer sur cet appareil"}</button>}
          {device === "on" && <p className="muted" style={{ margin: "0 12px 8px", fontSize: 12.5 }}>Vous êtes prévenu même quand l'outil est fermé, avec le son de votre appareil.</p>}
          {pushErr && <p role="alert" style={{ margin: "0 12px 8px", fontSize: 12.5, color: "var(--nx-red)" }}>{pushErr}</p>}
          {perm === "denied" && <p className="muted" style={{ margin: "0 12px 8px", fontSize: 12.5 }}>Alertes bloquées par le navigateur : autorisez-les dans les réglages du site.</p>}
          <ul>
            {items.length === 0 && <li className="muted" style={{ padding: 16 }}>Aucune notification pour l'instant.</li>}
            {items.map((n) => (
              <li key={n.id} className={n.id > lastRead ? "new" : undefined}>
                <Link href={n.link || "/"} onClick={() => setOpen(false)}>
                  <span className={`nx-notif-ico k-${n.kind}`}><Icon name={KIND[n.kind].icon} size={15} /></span>
                  <span><b>{n.title}</b>{n.body && <small>{n.body}</small>}<small className="muted">{KIND[n.kind].label} · {n.store} · {ago(n.at)}</small></span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
