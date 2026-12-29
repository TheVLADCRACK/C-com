"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Icon } from "@/components/ui/icons";
import { alertDone } from "@/server/actions/boutique";

/** Ouvre WhatsApp avec le message prêt, et note que le client est prévenu. */
export function AlertButton({ storeSlug, id, href, label }: { storeSlug: string; id: string; href: string; label: string }) {
  const router = useRouter(), [busy, start] = useTransition();
  return <a className="nx-btn sm" href={href} target="_blank" rel="noopener noreferrer" aria-label={label} aria-disabled={busy} onClick={() => start(async () => { await alertDone(storeSlug, id).catch(() => null); router.refresh(); })}><Icon name="message" size={14} /> Prévenir</a>;
}
