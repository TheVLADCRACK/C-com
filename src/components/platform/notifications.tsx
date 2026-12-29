"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/ui/icons";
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

const SOUND = "/sounds/notification-commande.mp3";
const RUNG_KEY = "nx:rung";

let audio: AudioContext | undefined, sample: Promise<AudioBuffer> | undefined;
/** Prépare le son, à appeler pendant un geste : les navigateurs refusent le son avant, et le coupent après une mise en veille. */
function prepare() {
  audio ??= new AudioContext();
  if (audio.state !== "running") void audio.resume();
  const ctx = audio;
  sample ??= fetch(SOUND).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b));
  sample.catch(() => { sample = undefined; }); // réseau coupé : nouvel essai la fois suivante
  return { ctx, sample };
}
/** Joue le son de C-com. Faux si le navigateur ne le permet pas à cet instant. */
async function play(): Promise<boolean> {
  try {
    const { ctx, sample: ready } = prepare(), buffer = await ready;
    if (ctx.state !== "running") return false;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start();
    return true;
  } catch { return false; } // son indisponible
}
const soundOn = () => { try { return localStorage.getItem(SOUND_KEY) !== "off"; } catch { return true; } };
/** Une alerte ne sonne qu'une fois sur l'appareil, même avec plusieurs onglets ouverts. */
async function ring(id: number): Promise<boolean> {
  if (!soundOn()) return true; // coupé par l'utilisateur : le téléphone se tait aussi
  if (audio?.state !== "running") { try { prepare(); } catch { /* son indisponible */ } return false; } // onglet muet : un autre onglet ou le téléphone sonnera
  try {
    if (Number(localStorage.getItem(RUNG_KEY)) >= id) return true;
    localStorage.setItem(RUNG_KEY, String(id));
  } catch { /* stockage indisponible */ }
  return play();
}

async function systemAlert(n: Note, silent: boolean) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted" || document.visibilityState === "visible") return;
  const reg = await navigator.serviceWorker?.getRegistration();
  const opts = { body: n.body, tag: `nx-${n.id}`, icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", data: { link: n.link }, silent }; // le son de C-com remplace celui du système
  if (reg) await reg.showNotification(n.title, opts);
  else new Notification(n.title, opts);
}

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : new Date(iso).toLocaleDateString("fr-FR");
};

/** Cloche de l'outil : sonde le serveur toutes les 20 s, joue le son de C-com et prévient aussi quand l'application est en arrière-plan. */
export function NotificationBell() {
  const [items, setItems] = useState<Note[]>([]);
  const [lastRead, setLastRead] = useState(0);
  const [open, setOpen] = useState(false);
  const [sound, setSound] = useState(true);
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");
  const top = useRef(0);
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSound(soundOn());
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
      router.refresh(); // commandes et compteurs à jour sans recharger
      const quiet = await ring(r.items[0]!.id); // une seule fois, même pour plusieurs alertes
      r.items.slice(0, 3).forEach((n) => void systemAlert(n, quiet));
    };
    void tick();
    const timer = setInterval(tick, EVERY);
    const wake = () => { if (document.visibilityState === "visible") void tick(); };
    document.addEventListener("visibilitychange", wake);
    const unlock = () => { try { prepare(); } catch { /* son indisponible */ } };
    window.addEventListener("pointerdown", unlock);
    // Alerte reçue par le service worker : le son part tout de suite, sans attendre le prochain sondage.
    const pushed = async (e: MessageEvent) => {
      if (e.data?.type !== "ccom-note") return;
      if (await ring(Number(e.data.id))) e.ports[0]?.postMessage(1);
      void tick();
    };
    navigator.serviceWorker?.addEventListener("message", pushed);
    return () => { alive = false; clearInterval(timer); document.removeEventListener("visibilitychange", wake); window.removeEventListener("pointerdown", unlock); navigator.serviceWorker?.removeEventListener("message", pushed); };
  }, [router]);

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
    if (next) void play();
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
