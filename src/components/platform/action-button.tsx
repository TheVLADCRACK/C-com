"use client";
import { useState, useTransition } from "react";
import { Icon, type IconName } from "@/components/ui/icons";
import type { ActionResult } from "@/server/actions/manage";

/** Bouton qui lance une Server Action et affiche son résultat à côté. */
export function ActionButton({ action, icon, small, children }: { action: () => Promise<ActionResult>; icon: IconName; small?: boolean; children: React.ReactNode }) {
  const [busy, start] = useTransition(), [res, setRes] = useState<ActionResult | null>(null);
  const run = () => start(async () => setRes(await action().catch((): ActionResult => ({ ok: false, error: "Connexion interrompue. Réessayez." }))));
  return (
    <span style={{ display: "inline-flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
      <button type="button" className={`nx-btn${small ? " sm" : ""}`} disabled={busy} onClick={run}><Icon name={icon} size={small ? 14 : 16} /> {busy ? "En cours…" : children}</button>
      {res && <small role={res.ok ? "status" : "alert"} style={{ color: `var(--nx-${res.ok ? "green" : "red"})` }}>{res.ok ? res.message : res.error}</small>}
    </span>
  );
}
