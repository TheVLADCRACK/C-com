"use client";
import { type Cur, moneyIn } from "@/lib/countries";
import { type Dict, type Lang, type T, translator } from "@/lib/i18n";
import { MAX_QTY, type Promo } from "@/lib/promo";
import type { ShopStyle } from "@/lib/types";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

// Étape A : panier côté navigateur (prix toujours relus depuis le catalogue fourni par le serveur).
// Étape B : remplacé par le cookie HTTP-only et des Server Actions ; le serveur recalcule tout à la commande.
export type CatalogItem = { sku: string; productSlug: string; productName: string; variantTitle: string; category: string; companion: string; price: number; available: number; image: string | null };
type Line = { sku: string; qty: number };
type Ctx = {
  base: string;
  storeSlug: string;
  lines: (CatalogItem & { qty: number })[];
  count: number;
  subtotal: number;
  add: (sku: string, qty?: number) => void;
  addAll: (items: Line[]) => void;
  set: (sku: string, qty: number) => void;
  clear: () => void;
  find: (sku: string) => CatalogItem | undefined;
  /** Première version disponible d'un produit. */
  first: (slug: string) => CatalogItem | undefined;
  /** Promotions publiques et code saisi par le client (vérifié par le serveur). */
  promos: Promo[];
  typed: Promo | null;
  setTyped: (p: Promo | null) => void;
  /** Panneau du panier. */
  open: boolean;
  setOpen: (v: boolean) => void;
  /** Aperçu de l'éditeur : habillage en cours de réglage. */
  setShop: (s: ShopStyle) => void;
  /** Langue, traduction, monnaie et pays du visiteur. */
  lang: Lang; t: T; cur: Cur; money: (fcfa: number) => string; country: string; countries: string[]; english: boolean;
  /** Un code promo est en cours : le lien « J'ai un code promo » s'affiche. */
  hasCode: boolean;
  buy: Buttons;
};
/** Boutons de commande de la boutique ; `whatsapp` : numéro, vide si le bouton est coupé. */
export type Buttons = { cart: boolean; direct: boolean; quick: boolean; whatsapp: string };
export type Visitor = { lang: Lang; dict: Dict | null; cur: Cur; country: string; countries: string[]; english: boolean; hasCode: boolean; buy: Buttons };

/** Habillage de la boutique. */
export const ShopStyleCtx = createContext<ShopStyle>({});

const CartCtx = createContext<Ctx | null>(null);

export function StoreProvider({ base, storeSlug, catalog, promos, visitor, shop: published = {}, children }: { visitor: Visitor; base: string; storeSlug: string; catalog: CatalogItem[]; promos: Promo[]; shop?: ShopStyle; children: React.ReactNode }) {
  const key = `cart:${storeSlug}`;
  const [raw, setRaw] = useState<Line[]>([]), [open, setOpen] = useState(false), [draft, setShop] = useState<ShopStyle | null>(null);
  const shop = draft ?? published;
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(key) ?? "[]");
      if (Array.isArray(v)) setRaw(v.filter((l) => typeof l?.sku === "string" && Number.isInteger(l?.qty) && l.qty > 0).slice(0, 20));
    } catch {}
  }, [key]);
  const codeKey = `promo:${storeSlug}`, [typed, setPromo] = useState<Promo | null>(null);
  useEffect(() => { try { setPromo(JSON.parse(sessionStorage.getItem(codeKey) ?? "null") as Promo | null); } catch { /* stockage indisponible */ } }, [codeKey]);
  const setTyped = (p: Promo | null) => { setPromo(p); try { if (p) sessionStorage.setItem(codeKey, JSON.stringify(p)); else sessionStorage.removeItem(codeKey); } catch { /* stockage indisponible */ } };
  const save = useCallback((next: Line[]) => {
    setRaw(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
  }, [key]);

  const bySku = useMemo(() => new Map(catalog.map((c) => [c.sku, c])), [catalog]);
  const lines = raw.flatMap((l) => {
    const c = bySku.get(l.sku);
    return c ? [{ ...c, qty: Math.min(l.qty, Math.max(c.available, 0), MAX_QTY) }] : [];
  }).filter((l) => l.qty > 0);

  const { dict, cur: money, lang } = visitor, t = useMemo(() => translator(dict), [dict]), write = useMemo(() => moneyIn(money), [money]);
  const addAll = (items: Line[]) => {
    save(items.reduce((list, { sku, qty }) => (list.some((l) => l.sku === sku) ? list.map((l) => (l.sku === sku ? { ...l, qty: l.qty + qty } : l)) : [...list, { sku, qty }]), raw));
    if (shop.drawer !== false) setOpen(true);
  };
  const value: Ctx = {
    lang, t, cur: money, money: write, country: visitor.country, countries: visitor.countries, english: visitor.english, hasCode: visitor.hasCode, buy: visitor.buy, base, storeSlug, lines, promos, typed, setTyped,
    count: lines.reduce((n, l) => n + l.qty, 0),
    subtotal: lines.reduce((n, l) => n + l.qty * l.price, 0),
    add: (sku, qty = 1) => addAll([{ sku, qty }]), addAll,
    set: (sku, qty) => save(qty <= 0 ? raw.filter((l) => l.sku !== sku) : raw.map((l) => (l.sku === sku ? { ...l, qty } : l))),
    clear: () => { save([]); setTyped(null); },
    find: (sku) => bySku.get(sku), first: (slug) => { const all = catalog.filter((c) => c.productSlug === slug); return all.find((c) => c.available > 0) ?? all[0]; }, open, setOpen, setShop,
  };
  return <ShopStyleCtx value={shop}><CartCtx.Provider value={value}>{children}</CartCtx.Provider></ShopStyleCtx>;
}

export function useStore() {
  const c = useContext(CartCtx);
  if (!c) throw new Error("useStore hors de StoreProvider");
  return c;
}
