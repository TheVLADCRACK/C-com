"use client";
import type { Promo } from "@/lib/promo";
import type { ShopStyle } from "@/lib/types";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

// Étape A : panier côté navigateur (prix toujours relus depuis le catalogue fourni par le serveur).
// Étape B : remplacé par le cookie HTTP-only et des Server Actions ; le serveur recalcule tout à la commande.
export type CatalogItem = { sku: string; productSlug: string; productName: string; variantTitle: string; category: string; price: number; available: number; image: string | null };
type Line = { sku: string; qty: number };
type Ctx = {
  base: string;
  storeSlug: string;
  lines: (CatalogItem & { qty: number })[];
  count: number;
  subtotal: number;
  add: (sku: string, qty?: number) => void;
  set: (sku: string, qty: number) => void;
  clear: () => void;
  find: (sku: string) => CatalogItem | undefined;
  /** Promotions publiques et code saisi par le client (vérifié par le serveur). */
  promos: Promo[];
  typed: Promo | null;
  setTyped: (p: Promo | null) => void;
  /** Panneau du panier. */
  open: boolean;
  setOpen: (v: boolean) => void;
  /** Aperçu de l'éditeur : habillage en cours de réglage. */
  setShop: (s: ShopStyle) => void;
};

/** Habillage de la boutique. */
export const ShopStyleCtx = createContext<ShopStyle>({});

const CartCtx = createContext<Ctx | null>(null);

export function StoreProvider({ base, storeSlug, catalog, promos, shop: published = {}, children }: { base: string; storeSlug: string; catalog: CatalogItem[]; promos: Promo[]; shop?: ShopStyle; children: React.ReactNode }) {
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
    return c ? [{ ...c, qty: Math.min(l.qty, Math.max(c.available, 0), 5) }] : [];
  }).filter((l) => l.qty > 0);

  const value: Ctx = {
    base, storeSlug, lines, promos, typed, setTyped,
    count: lines.reduce((n, l) => n + l.qty, 0),
    subtotal: lines.reduce((n, l) => n + l.qty * l.price, 0),
    add: (sku, qty = 1) => {
      const cur = raw.find((l) => l.sku === sku);
      save(cur ? raw.map((l) => (l.sku === sku ? { ...l, qty: l.qty + qty } : l)) : [...raw, { sku, qty }]);
      if (shop.drawer !== false) setOpen(true);
    },
    set: (sku, qty) => save(qty <= 0 ? raw.filter((l) => l.sku !== sku) : raw.map((l) => (l.sku === sku ? { ...l, qty } : l))),
    clear: () => { save([]); setTyped(null); },
    find: (sku) => bySku.get(sku), open, setOpen, setShop,
  };
  return <ShopStyleCtx value={shop}><CartCtx.Provider value={value}>{children}</CartCtx.Provider></ShopStyleCtx>;
}

export function useStore() {
  const c = useContext(CartCtx);
  if (!c) throw new Error("useStore hors de StoreProvider");
  return c;
}
