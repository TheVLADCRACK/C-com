"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/icons";
import { leaveReview } from "@/server/actions/shop";
import { useStore } from "./cart";

const MAX_PHOTO = 10 * 1024 * 1024;
/** Photo de téléphone réduite avant l'envoi : quelques centaines de Ko au lieu de plusieurs Mo. L'original part si le navigateur ne sait pas la lire. */
async function shrink(file: File): Promise<File> {
  try {
    const img = await createImageBitmap(file, { imageOrientation: "from-image" }), k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = Object.assign(document.createElement("canvas"), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
    return blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}

type Item = { slug: string; name: string; image: string | null };
/** Fenêtre d'avis d'un client livré : étoiles, prénom, nom et commentaire ; photos facultatives. Un produit après l'autre. */
export function ReviewForm({ number, token, items: left, firstName, lastName }: { number: string; token: string; items: Item[]; firstName: string; lastName: string }) {
  // Liste figée à l'ouverture : la page se relit après chaque avis et retire le produit noté.
  const { storeSlug, t } = useStore(), [items] = useState(left), [i, setI] = useState(0), [rating, setRating] = useState(0), [err, setErr] = useState(""), [busy, start] = useTransition();
  const p = items[i];
  if (!p) return <div className="sf-panel sf-glass sf-reviewcard" role="status"><span className="ok"><Icon name="check" size={26} /></span><h1 className="sf-h">{t("Merci pour votre avis")}</h1><p className="sf-muted">{t("Il est déjà en ligne et aide les prochains clients.")}</p></div>;
  return (
    <form key={p.slug} className="sf-panel sf-glass sf-reviewcard" noValidate onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget), get = (k: string) => String(f.get(k) ?? "").trim();
      if (!rating) return setErr(t("Choisissez le nombre d'étoiles."));
      if (!get("firstName") || !get("lastName")) return setErr(t("Indiquez votre prénom et votre nom."));
      if (get("text").length < 5) return setErr(t("Écrivez votre commentaire."));
      setErr("");
      start(async () => {
        for (const k of ["avatar", "photo"]) {
          const file = f.get(k);
          if (!(file instanceof File) || !file.size) { f.delete(k); continue; }
          const small = await shrink(file);
          if (small.size > MAX_PHOTO) return setErr(t("Photo refusée : JPEG, PNG ou WebP, 10 Mo au maximum."));
          f.set(k, small);
        }
        f.set("number", number); f.set("token", token); f.set("productSlug", p.slug); f.set("rating", String(rating));
        const r = await leaveReview(storeSlug, f).catch(() => ({ ok: false as const, error: t("Connexion interrompue. Réessayez.") }));
        if (!r.ok) return setErr(r.error);
        setRating(0); setI(i + 1); window.scrollTo({ top: 0 });
      });
    }}>
      {p.image && <img className="product" src={p.image} alt="" width={96} height={96} />}
      <h1 className="sf-h">{t("Que pensez-vous de cet achat ?")}</h1>
      <p className="sf-muted">{p.name}{items.length > 1 && ` (${i + 1}/${items.length})`}</p>
      <div role="radiogroup" aria-label={t("Votre note")} className="stars">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={t("{0} sur 5", n)} data-on={n <= rating || undefined} onClick={() => { setRating(n); setErr(""); }}>★</button>)}</div>
      <div className="sf-two">
        <label className="sf-field"><span>{t("Prénom")}</span><input className="sf-input" name="firstName" autoComplete="given-name" defaultValue={firstName} maxLength={60} /></label>
        <label className="sf-field"><span>{t("Nom")}</span><input className="sf-input" name="lastName" autoComplete="family-name" defaultValue={lastName} maxLength={60} /></label>
      </div>
      <label className="sf-field"><span>{t("Votre commentaire")}</span><textarea name="text" maxLength={600} rows={4} /></label>
      <div className="sf-two"><Photo name="photo" label={t("Photo du produit")} /><Photo name="avatar" label={t("Votre photo")} /></div>
      {err && <p role="alert" className="sf-error">{err}</p>}
      <button className="sf-btn primary lg block" disabled={busy}>{busy ? t("Envoi…") : t("Publier mon avis")}</button>
      <small className="sf-muted">{t("Votre avis est public avec votre prénom, l'initiale de votre nom, votre ville et les photos ajoutées.")}</small>
    </form>
  );
}

function Photo({ name, label }: { name: string; label: string }) {
  const { t } = useStore(), [src, setSrc] = useState(""), last = useRef("");
  useEffect(() => () => URL.revokeObjectURL(last.current), []);
  return (
    <label className="sf-photo">
      {src ? <img src={src} alt="" /> : <Icon name="image" size={20} />}
      <span>{label}<small>{t("Facultatif")}</small></span>
      <input type="file" name={name} accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = e.target.files?.[0]; URL.revokeObjectURL(last.current); last.current = f ? URL.createObjectURL(f) : ""; setSrc(last.current); }} />
    </label>
  );
}
