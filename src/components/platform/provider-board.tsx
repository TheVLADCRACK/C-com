"use client";
import { useState, useTransition } from "react";
import { Icon } from "@/components/ui/icons";
import { dateTimeFr } from "@/lib/format";
import { COUNTRIES } from "@/lib/payment";
import { orderProviders, saveProvider, testProvider } from "@/server/actions/console";
import { ActionButton } from "./action-button";

type P = { id: string; label: string; enabled: boolean; configured: boolean; live: boolean; webhook: boolean; down: boolean; countries: string[]; covers: string[]; keys: string[]; events: string; lastOk: string | null; lastError: string; lastErrorAt: string | null; tries: number; paid: number; lastHook: string | null };

const state = (p: P): [string, string] => (!p.enabled ? ["Désactivé", "off"] : !p.configured ? ["Clés à renseigner", "wait"] : p.down ? ["Écarté, reprise automatique", "bad"] : p.live ? ["En service", "ok"] : ["En service, mode test", "info"]);

/** Ordre d'essai, activation et pays des prestataires. Chaque changement est enregistré aussitôt. */
export function ProviderBoard({ providers, hookBase }: { providers: P[]; hookBase: string }) {
  const [list, setList] = useState(providers), [error, setError] = useState(""), [busy, start] = useTransition();
  const [seen, setSeen] = useState(providers);
  if (seen !== providers) { setSeen(providers); setList(providers); } // données rafraîchies par le serveur
  // Affiché tout de suite, annulé si le serveur refuse.
  const apply = (next: P[], save: () => Promise<{ ok: boolean; error?: string }>) => {
    const before = list;
    setList(next); setError("");
    start(async () => { const r = await save().catch(() => ({ ok: false, error: "Connexion interrompue. Réessayez." })); if (!r.ok) { setList(before); setError(r.error ?? ""); } });
  };
  const move = (i: number, d: -1 | 1) => { const n = [...list]; [n[i], n[i + d]] = [n[i + d]!, n[i]!]; apply(n, () => orderProviders(n.map((p) => p.id))); };
  const change = (p: P, v: Partial<P>) => { const x = { ...p, ...v }; apply(list.map((y) => (y.id === p.id ? x : y)), () => saveProvider(p.id, { enabled: x.enabled, countries: x.countries })); };
  return (
    <section className="nx-panel" aria-busy={busy}>
      <header><span className="nx-label">Prestataires, dans l'ordre d'essai</span>{error && <small role="alert" style={{ color: "var(--nx-red)" }}>{error}</small>}</header>
      <div style={{ marginTop: 12 }}>
        {list.map((p, i) => {
          const [label, tone] = state(p);
          return (
            <article className="nx-prov" key={p.id} data-off={!p.enabled}>
              <div className="top">
                <span className="rank">{i + 1}</span>
                <strong style={{ fontSize: 16 }}>{p.label}</strong>
                <span className={`nx-pill ${tone}`}>{label}</span>
                <div>
                  <button type="button" className="nx-btn sm icon" disabled={i === 0 || busy} onClick={() => move(i, -1)} aria-label={`Monter ${p.label}`}><Icon name="up" size={16} /></button>
                  <button type="button" className="nx-btn sm icon" disabled={i === list.length - 1 || busy} onClick={() => move(i, 1)} aria-label={`Descendre ${p.label}`}><Icon name="down" size={16} /></button>
                  <label style={{ display: "inline-flex", alignItems: "center", marginLeft: 8 }}><span className="sr-only">Activer {p.label}</span><input type="checkbox" className="nx-toggle" checked={p.enabled} disabled={busy} onChange={(e) => change(p, { enabled: e.target.checked })} /></label>
                </div>
              </div>
              <small style={{ color: "var(--nx-muted)", fontSize: 13 }}>
                {p.tries ? `${p.paid} réussis sur ${p.tries} en 30 jours. ` : "Aucun paiement en 30 jours. "}
                {p.lastOk && `Dernière réponse le ${dateTimeFr(p.lastOk)}. `}{p.lastHook && `Dernier webhook le ${dateTimeFr(p.lastHook)}. `}
                {p.down && p.lastErrorAt && `Panne du ${dateTimeFr(p.lastErrorAt)} : ${p.lastError}`}
              </small>
              <details>
                <summary style={{ cursor: "pointer", fontWeight: 600, width: "fit-content" }}>Pays et connexion</summary>
                <div className="nx-grid" style={{ marginTop: 16 }}>
                  <fieldset className="nx-chips"><legend>Pays où ce prestataire est utilisé</legend>
                    {p.covers.map((c) => <label key={c}><input type="checkbox" checked={p.countries.includes(c)} disabled={busy} onChange={(e) => change(p, { countries: e.target.checked ? [...p.countries, c] : p.countries.filter((x) => x !== c) })} />{COUNTRIES[c] ?? c}</label>)}
                  </fieldset>
                  <dl className="nx-dl">
                    <dt>Clés</dt><dd style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{p.keys.map((k) => <code key={k}>{k}</code>)}</dd>
                    <dt>Webhook</dt><dd><code>{hookBase}/{p.id}</code> <span className={`nx-pill ${p.webhook ? "ok" : "wait"}`}>{p.webhook ? "Secret présent" : "Secret absent"}</span></dd>
                    <dt>Événements</dt><dd>{p.events}</dd>
                  </dl>
                  <p style={{ color: "var(--nx-muted)", fontSize: 13 }}>Les clés se renseignent dans l'environnement du serveur, jamais ici.</p>
                  {p.configured && <ActionButton action={testProvider.bind(null, p.id)} icon="zap" small>Tester la connexion</ActionButton>}
                </div>
              </details>
            </article>
          );
        })}
      </div>
    </section>
  );
}
