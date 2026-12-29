"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useContext, useState, useTransition } from "react";
import { COUNTRY } from "@/lib/countries";
import { Icon, type IconName } from "@/components/ui/icons";
import { Marquee } from "./marquee";
import { ShopStyleCtx, useStore } from "./cart";

export function StoreHeader({ name, logo }: { name: string; logo: string }) {
  const { base, count, t, buy } = useStore();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const { menu, announce, announceHref, announceMove } = useContext(ShopStyleCtx);
  const links: { href: string; label: string; icon: IconName }[] = menu?.length
    ? menu.map((l) => ({ href: l.href.startsWith("/") ? `${base}${l.href}` : l.href, label: l.label, icon: "chevronRight" }))
    : [{ href: `${base}/`, label: t("Accueil"), icon: "store" }, { href: `${base}/shop`, label: "Shop", icon: "box" }, { href: `${base}/blog`, label: "Blog", icon: "pen" }];
  const active = (href: string) => (href.endsWith("/") ? path === href || path === href.slice(0, -1) : path.startsWith(href));
  return (<>
    {announce && (announceMove ? <Marquee className="sf-announce" speed="normal" items={announce.split("|").map((x) => x.trim()).filter(Boolean).map((x) => (announceHref ? <Link key={x} href={`${base}${announceHref}`}>{x}</Link> : <span key={x}>{x}</span>))} /> : announceHref ? <Link className="sf-announce" href={`${base}${announceHref}`}>{announce}</Link> : <p className="sf-announce">{announce}</p>)}
    <header className="sf-header">
      <div className="sf-wrap">
        <div className="sf-nav sf-glass">
          <Link href={`${base}/`} className="sf-logo">{logo && logo !== "/logo.svg" && <img src={logo} alt="" width={30} height={30} />} {name}</Link>
          <nav className="links" aria-label={t("Navigation principale")}>
            {links.map((l) => <Link key={l.href} href={l.href} aria-current={active(l.href) ? "page" : undefined}>{l.label}</Link>)}
          </nav>
          <div className="tools">
            <VisitorChoice className="desk" />
            <Link href={`${base}/recherche`} className="sf-iconbtn" aria-label={t("Rechercher")}><Icon name="search" size={19} /></Link>
            {buy.cart && <Link href={`${base}/panier`} className="sf-iconbtn" aria-label={t("Panier : {0}", count)}>
              <Icon name="cart" size={19} />
              {count > 0 && <span className="sf-badge">{count}</span>}
            </Link>}
            <Link href={`${base}/suivi-commande`} className="sf-iconbtn track" aria-label={t("Suivre ma commande")}><Icon name="truck" size={19} /></Link>
            <button className="sf-iconbtn sf-menu" aria-label={t("Menu")} aria-expanded={open} onClick={() => setOpen(!open)}><Icon name={open ? "x" : "menu"} size={20} /></button>
          </div>
        </div>
        {open && (
          <nav className="sf-drawer sf-glass" aria-label={t("Menu")}>
            {[...links, { href: `${base}/suivi-commande`, label: t("Suivre ma commande"), icon: "truck" as IconName }, { href: `${base}/contact`, label: "Contact", icon: "message" as IconName }].map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} aria-current={active(l.href) ? "page" : undefined}><Icon name={l.icon} size={18} /> {l.label}</Link>
            ))}
            <VisitorChoice />
          </nav>
        )}
      </div>
    </header>
  </>);
}

/** Garde un choix du visiteur un an sur son appareil, et l'applique sans changer de page. */
function useKeep() {
  const router = useRouter(), [busy, start] = useTransition();
  return { busy, keep: (name: "lang" | "pays", v: string) => start(() => { document.cookie = `${name}=${v}; path=/; max-age=31536000; samesite=lax`; router.refresh(); }) };
}
export function CountrySelect({ onChange }: { onChange?: () => void }) {
  const { country, countries, lang, t } = useStore(), { busy, keep } = useKeep();
  return <select aria-label={t("Pays de livraison")} value={country} disabled={busy} onChange={(e) => { onChange?.(); keep("pays", e.target.value); }}>{countries.map((c) => <option key={c} value={c}>{COUNTRY[c]![lang === "en" ? "en" : "name"]}</option>)}</select>;
}
function VisitorChoice({ className = "" }: { className?: string }) {
  const { lang, english, countries } = useStore(), { busy, keep } = useKeep(), other = lang === "fr" ? "en" : "fr";
  if (!english && countries.length < 2) return null;
  return (
    <div className={`sf-visitor ${className}`} aria-busy={busy}>
      {countries.length > 1 && <CountrySelect />}
      {english && <button type="button" lang={other} disabled={busy} aria-label={other === "en" ? "Switch to English" : "Passer en français"} onClick={() => keep("lang", other)}><span data-on={lang === "fr" || undefined}>FR</span><span data-on={lang === "en" || undefined}>EN</span></button>}
    </div>
  );
}
