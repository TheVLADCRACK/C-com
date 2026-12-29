"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/icons";
import type { Area } from "@/lib/access";
import { signOutAction } from "@/server/auth-actions";
import { InstallButton } from "./install";

type StoreLite = { slug: string; name: string; logo: string; status: string; areas: Area[] };
type Item = { href: string; label: string; icon: IconName; area?: Area; count?: number; exact?: boolean; main?: boolean };

export function Sidebar({ stores, pending, unread = {}, errors, access, user }: { stores: StoreLite[]; pending: Record<string, number>; unread?: Record<string, number>; errors: number; access: { owner: boolean; console: boolean }; user: { name: string; role: string } }) {
  const path = usePathname();
  const slug = path.match(/^\/b\/([^/]+)/)?.[1];
  const current = stores.find((s) => s.slug === slug);
  const b = slug ? `/b/${slug}` : "";

  // Dans une boutique : seulement ses menus (la plateforme reste accessible par le sélecteur en haut).
  const all: { title: string; items: Item[] }[] = current
    ? [
        { title: "Boutique", items: [
          { href: b, label: "Tableau de bord", main: true, area: "compta", icon: "dashboard", exact: true },
          { href: `${b}/commandes`, label: "Commandes", main: true, area: "commandes", icon: "orders", count: pending[current.slug] },
          { href: `${b}/produits`, label: "Produits", main: true, area: "catalogue", icon: "box" },
          { href: `${b}/promotions`, label: "Promotions", area: "catalogue", icon: "gift" },
          { href: `${b}/paniers`, label: "Relances", area: "commandes", icon: "cart" },
          { href: `${b}/clients`, label: "Clients", main: true, area: "commandes", icon: "users" },
          { href: `${b}/messages`, label: "Messages", area: "commandes", icon: "inbox", count: unread[current.slug] },
          { href: `${b}/avis`, label: "Avis clients", area: "commandes", icon: "star" },
        ] },
        { title: "Gestion", items: [
          { href: `${b}/compta`, label: "Comptabilité", area: "compta", icon: "wallet" },
          { href: `${b}/achats`, label: "Achats et stock", area: "compta", icon: "stock" },
          { href: `${b}/depenses`, label: "Dépenses et pertes", area: "compta", icon: "cash" },
          { href: `${b}/campagnes`, label: "Campagnes et pixels", area: "compta", icon: "pixel" },
          { href: `${b}/livraison`, label: "Livraison", area: "reglages", icon: "truck" },
          { href: `${b}/paiements`, label: "Paiements", area: "compta", icon: "card" },
        ] },
        { title: "Site", items: [
          { href: `${b}/editeur`, label: "Éditeur de site", area: "site", icon: "layout" },
          { href: `${b}/popups`, label: "Fenêtres", area: "site", icon: "layers" },
          { href: `${b}/boutons`, label: "Boutons de commande", area: "reglages", icon: "zap" },
          { href: `${b}/formulaire`, label: "Formulaire de commande", area: "reglages", icon: "receipt" },
          { href: `${b}/categories`, label: "Catégories", area: "catalogue", icon: "tag" },
          { href: `${b}/articles`, label: "Articles", area: "site", icon: "pen" },
          { href: `${b}/pages`, label: "Pages", area: "site", icon: "file" },
          { href: `${b}/anglais`, label: "Version anglaise", area: "site", icon: "globe" },
          { href: `${b}/parametres`, label: "Paramètres", area: "reglages", icon: "settings" },
          { href: `${b}/journal`, label: "Journal d'activité", area: "reglages", icon: "history" },
        ] },
      ]
    : [
        { title: "Console", items: [
          { href: "/", label: "Vue d'ensemble", icon: "dashboard", exact: true },
          { href: "/boutiques", label: "Boutiques", icon: "store" },
        ] },
        ...(access.console ? [{ title: "Technique", items: [
          { href: "/paiements", label: "Paiements", icon: "card" },
          { href: "/surveillance", label: "Surveillance", icon: "chart", count: errors },
          { href: "/telegram", label: "Alertes Telegram", icon: "bell" },
          { href: "/journal", label: "Journal", icon: "history" },
        ] as Item[] }] : []),
        { title: "Compte", items: [
          ...(access.owner ? [{ href: "/equipe", label: "Équipe et droits", icon: "shield" } as Item] : []),
          { href: "/parametres", label: "Paramètres", icon: "settings" },
        ] },
      ];
  const groups = all.map((g) => ({ ...g, items: g.items.filter((i) => !i.area || current?.areas.includes(i.area)) })).filter((g) => g.items.length);

  const isActive = (i: Item) => (i.exact ? path === i.href || path === `${i.href}/` : path === i.href || path.startsWith(`${i.href}/`));
  // Mobile : quatre onglets, le reste dans « Menu ».
  const flat = groups.flatMap((g) => g.items);
  const tabs = [...flat.filter((i) => i.main), ...flat.filter((i) => !i.main)].slice(0, 4);
  const menu = groups.map((g) => (
    <nav className="nx-nav" key={g.title} aria-label={g.title}>
      <div className="nx-nav-title">{g.title}</div>
      {g.items.map((i) => (
        <Link key={i.href} href={i.href || "/"} aria-current={isActive(i) ? "page" : undefined}>
          <Icon name={i.icon} /> {i.label}
          {!!i.count && <span className="count">{i.count}</span>}
        </Link>
      ))}
    </nav>
  ));
  const me = (
    <div className="nx-me">
      <span className="nx-avatar">{user.name.slice(0, 1)}</span>
      <span style={{ minWidth: 0, flex: 1 }}>
        <strong>{user.name}</strong>
        <small>{user.role}</small>
      </span>
      <form action={signOutAction}><button type="submit" className="nx-iconbtn" style={{ width: 30, height: 30 }} aria-label="Se déconnecter"><Icon name="logout" size={15} /></button></form>
    </div>
  );

  return (
    <aside className="nx-side">
      <div className="nx-brand">
        <img src="/logo.svg" alt="" /><span>C-com</span>
      </div>
      <details className="nx-switch" key={path}>
        <summary>
          <span className="logo">{current ? <img src={current.logo} alt="" /> : <img src="/logo.svg" alt="" style={{ padding: 6, background: "var(--nx-accent-soft)" }} />}</span>
          <span style={{ minWidth: 0, flex: 1 }}>
            <small>{current ? "Boutique" : "Espace"}</small>
            <strong>{current?.name ?? "Console"}</strong>
          </span>
          <Icon name="updown" size={16} />
        </summary>
        <div className="nx-switch-menu" role="menu">
          <Link href="/" aria-current={!current}>
            <img src="/logo.svg" alt="" style={{ padding: 3 }} /> Console
          </Link>
          <hr />
          {stores.map((s) => (
            <Link key={s.slug} href={`/b/${s.slug}`} aria-current={s.slug === slug}>
              <img src={s.logo} alt="" /> {s.name}
              {s.status === "draft" && <span className="nx-pill off" style={{ marginLeft: "auto" }}>Brouillon</span>}
            </Link>
          ))}
          {access.console && <><hr /><Link href="/boutiques/nouvelle"><Icon name="plus" /> Créer une boutique</Link></>}
        </div>
      </details>
      {menu}
      <div className="nx-foot"><InstallButton />{me}</div>
      <nav className="nx-bottom" aria-label="Raccourcis">
        {tabs.map((i) => (
          <Link key={i.href} href={i.href || "/"} aria-current={isActive(i) ? "page" : undefined}>
            <span className="ic"><Icon name={i.icon} size={19} />{!!i.count && <span className="count">{i.count}</span>}</span>
            {i.main && i.exact ? "Accueil" : i.label}
          </Link>
        ))}
        <button type="button" popoverTarget="nx-menu" aria-current={!tabs.some(isActive) || undefined}><span className="ic"><Icon name="menu" size={19} /></span>Menu</button>
      </nav>
      {/* La clé referme la feuille après chaque navigation. */}
      <div className="nx-sheet" id="nx-menu" popover="auto" key={`menu${path}`}><InstallButton />{menu}{me}</div>
    </aside>
  );
}
