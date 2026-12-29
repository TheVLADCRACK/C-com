"use client";
import { useState, useTransition } from "react";
import type { Popup } from "@/lib/popup";
import { subscribe } from "@/server/actions/shop";
import { useStore } from "./cart";

/** Inscription aux nouveautés : consentement explicite, enregistré côté serveur. `popup` : champs choisis par la boutique, et code offert. */
export function SubscribeForm({ id, button, buttonClass = "sf-btn primary", inputClass, popup, onDone }: { id: string; button: string; buttonClass?: string; inputClass?: string; popup?: Popup; onDone?: (code: string) => void }) {
  const { storeSlug, t } = useStore(), ask = popup?.ask ?? "whatsapp";
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const input = (name: "phone" | "email" | "name", label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => <>
    <label className="sr-only" htmlFor={`${id}-${name}`}>{label}</label>
    <input id={`${id}-${name}`} name={name} className={inputClass} placeholder={label} required {...props} />
  </>;
  return (
    <>
      <form onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget, f = new FormData(form), get = (k: string) => String(f.get(k) ?? "");
        start(async () => {
          const r = await subscribe(storeSlug, { phone: get("phone"), email: get("email"), name: get("name"), popup: popup?.id ?? "" }).catch(() => ({ ok: false as const, error: t("Connexion interrompue. Réessayez.") }));
          setMsg(r.ok ? t("C'est noté : un message par mois au plus, désinscription à tout moment.") : r.error);
          if (r.ok) { form.reset(); if (r.code) onDone?.(r.code); }
        });
      }}>
        {popup?.askName && input("name", t("Votre prénom"), { autoComplete: "given-name", maxLength: 60 })}
        {ask !== "email" && input("phone", t("Votre numéro WhatsApp"), { inputMode: "tel", autoComplete: "tel", maxLength: 30, required: ask !== "deux" })}
        {ask !== "whatsapp" && input("email", ask === "deux" ? t("ou votre email") : t("Votre email"), { type: "email", autoComplete: "email", maxLength: 120, required: ask !== "deux" })}
        <button className={buttonClass} type="submit" disabled={pending}>{button}</button>
      </form>
      <p className="sf-muted" role="status" style={{ fontSize: 13, marginTop: 10, minHeight: 20 }}>{msg}</p>
    </>
  );
}
