"use client";
import { useState } from "react";
import { Icon } from "@/components/ui/icons";

export type Theme = "clair" | "sombre" | undefined;
/** Retenu sur cet appareil ; sans choix, l'outil suit le réglage de l'appareil. */
function apply(theme: Theme) {
  const root = document.querySelector<HTMLElement>(".nx");
  if (!root) return;
  if (theme) root.dataset.theme = theme; else delete root.dataset.theme;
  document.cookie = `nx-theme=${theme ?? ""}; path=/; max-age=${theme ? 31536000 : 0}; samesite=lax`;
}

/** Raccourci de la barre du haut : passe de clair à sombre. */
export function ThemeToggle() {
  const flip = () => apply(getComputedStyle(document.querySelector(".nx")!).getPropertyValue("--nx-mode").trim() === "sombre" ? "clair" : "sombre");
  return <button type="button" className="nx-iconbtn nx-themebtn" aria-label="Changer entre thème clair et thème sombre" onClick={flip}><Icon name="moon" size={17} className="to-dark" /><Icon name="sun" size={17} className="to-light" /></button>;
}

/** Réglage complet (Paramètres). */
export function ThemeChoice({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useState(initial);
  return (
    <div className="nx-segment" role="group" aria-label="Thème de l'outil" style={{ justifySelf: "start" }}>
      {([[undefined, "Comme l'appareil"], ["clair", "Clair"], ["sombre", "Sombre"]] as const).map(([k, label]) => <button key={label} type="button" aria-current={theme === k} aria-pressed={theme === k} onClick={() => { apply(k); setTheme(k); }}>{label}</button>)}
    </div>
  );
}
