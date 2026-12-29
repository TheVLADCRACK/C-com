"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/icons";

type InstallEvent = Event & { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
const LATER = "nx:install", DONE = "nx:installed";
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* stockage indisponible */ } };

// Le navigateur propose l'installation une seule fois, parfois avant l'affichage de l'outil : on garde sa proposition.
let offer: InstallEvent | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());
if (typeof window !== "undefined") {
  if (matchMedia("(display-mode: standalone)").matches) write(DONE, "1"); // ouvert depuis son icône
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); offer = e as InstallEvent; write(DONE, null); changed(); }); // jamais proposé si déjà installé
  window.addEventListener("appinstalled", () => { offer = null; write(DONE, "1"); changed(); });
}

const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
/** Navigateur sans bouton d'installation, ou qui n'a pas encore fait sa proposition : la marche à suivre. */
const howTo = () => {
  const ua = navigator.userAgent;
  if (isIos()) return "Touchez Partager, puis « Sur l'écran d'accueil ».";
  if (/Android/.test(ua)) return "Menu du navigateur, puis « Installer l'application ».";
  if (/Firefox/.test(ua)) return "Ouvrez C-com dans Chrome ou Edge pour l'installer.";
  return /Chrome/.test(ua) ? "Icône d'installation à droite de la barre d'adresse." : "Menu Fichier, puis « Ajouter au Dock ».";
};

type State = "installed" | "offer" | "manual";
function useInstall() {
  const state = useSyncExternalStore<State>(
    (f) => { listeners.add(f); return () => { listeners.delete(f); }; },
    () => (offer ? "offer" : read(DONE) || matchMedia("(display-mode: standalone)").matches ? "installed" : "manual"),
    () => "installed", // au premier rendu : rien, puis l'état réel
  );
  const [help, setHelp] = useState("");
  const install = async () => {
    if (!offer) return setHelp(help ? "" : howTo());
    const e = offer;
    offer = null; // une proposition ne sert qu'une fois
    await e.prompt();
    if ((await e.userChoice).outcome === "accepted") write(DONE, "1");
    changed();
  };
  return { state, help, install };
}

/** Bouton permanent du menu, tant que C-com n'est pas installé sur l'appareil. */
export function InstallButton() {
  const { state, help, install } = useInstall();
  if (state === "installed") return null;
  return (
    <div className="nx-getapp">
      <button type="button" className="nx-btn" onClick={install}><Icon name="download" size={17} /> Installer C-com</button>
      {help && <small role="status">{help}</small>}
    </div>
  );
}

/** Bandeau qui propose l'installation ; « plus tard » le masque 7 jours. */
export function InstallApp() {
  const { state, help, install } = useInstall();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    setShown(Date.now() - Number(read(LATER)) > 7 * 86_400_000);
  }, []);
  if (!shown || state === "installed" || (state === "manual" && !isIos())) return null;
  return (
    <aside className="nx-install" aria-label="Installer C-com">
      <img src="/icons/icon-192.png" alt="" width={40} height={40} />
      <p><b>Installer C-com</b>{help && <small role="status">{help}</small>}</p>
      {!help && <button type="button" className="nx-btn dark" onClick={install}>Installer</button>}
      <button type="button" className="nx-iconbtn" aria-label="Plus tard" onClick={() => { write(LATER, String(Date.now())); setShown(false); }}><Icon name="x" size={16} /></button>
    </aside>
  );
}
