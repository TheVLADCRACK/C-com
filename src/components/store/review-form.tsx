"use client";
import { useState, useTransition } from "react";
import { sendReview } from "@/server/actions/shop";

/** Avis d'un client livré, sur un produit de sa commande. */
export function ReviewForm({ storeSlug, number, phone, product }: { storeSlug: string; number: string; phone: string; product: { slug: string; name: string } }) {
  const [rating, setRating] = useState(5), [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null), [busy, start] = useTransition();
  if (msg?.ok) return <p role="status">{msg.text}</p>;
  return (
    <form className="sf-reviewform" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      if (!f.get("consent")) return setMsg({ ok: false, text: "Cochez la case pour nous autoriser à publier votre avis." });
      start(async () => {
        const r = await sendReview(storeSlug, { number, phone, productSlug: product.slug, rating, text: String(f.get("text") ?? ""), consent: true }).catch(() => ({ ok: false, error: "Connexion interrompue. Réessayez." }));
        setMsg(r.ok ? { ok: true, text: `Merci ! Votre avis sur ${product.name} sera publié après relecture.` } : { ok: false, text: r.error ?? "Réessayez." });
      });
    }}>
      <strong>{product.name}</strong>
      <div role="radiogroup" aria-label={`Note de ${product.name}`} className="stars">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} sur 5`} data-on={n <= rating} onClick={() => setRating(n)}>★</button>)}</div>
      <label className="sf-field"><span>Votre avis</span><textarea name="text" required minLength={5} maxLength={600} /></label>
      <label className="sf-option" style={{ padding: "10px 14px" }}><input type="checkbox" name="consent" /><span>J'accepte que mon avis soit publié avec mon prénom et ma ville</span></label>
      {msg && <p role="alert" className="sf-error">{msg.text}</p>}
      <button className="sf-btn primary" type="submit" disabled={busy}>{busy ? "Envoi…" : "Envoyer mon avis"}</button>
    </form>
  );
}
