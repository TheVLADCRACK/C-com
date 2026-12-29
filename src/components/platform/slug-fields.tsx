"use client";
import { useState } from "react";

/** Nom et adresse : l'adresse suit le nom tant qu'on ne l'a pas modifiée. */
export function SlugFields({ label, name, before, after, max, glue, value }: { label: string; name: string; before: string; after: string; max: number; glue: "" | "-"; value?: { name: string; slug: string } }) {
  const [slug, setSlug] = useState(value?.slug ?? ""), [own, setOwn] = useState(!!value);
  const make = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, glue).replace(/^-+|-+$/g, "").slice(0, max);
  const follow = (e: { target: HTMLInputElement }) => { if (!own) setSlug(make(e.target.value)); };
  return (
    <>
      <label className="nx-field"><span>{label}</span><input className="nx-input" name={name} required minLength={2} maxLength={60} defaultValue={value?.name} onChange={follow} onBlur={follow} /></label>
      <label className="nx-field"><span>Adresse</span>
        <span className="nx-affix">{before && <span>{before}</span>}<input name="slug" required pattern="[a-z0-9\-]{2,60}" maxLength={max} value={slug} onChange={(e) => { setOwn(true); setSlug(e.target.value.toLowerCase()); }} />{after && <span>{after}</span>}</span>
      </label>
    </>
  );
}
