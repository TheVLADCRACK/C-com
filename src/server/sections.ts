import "server-only";
import { z } from "zod";
import { toReview, type TNode } from "@/lib/tabula";
import type { Section } from "@/lib/types";

const str = (max: number) => z.string().max(max);
const href = z.string().max(200).regex(/^(\/[\w\-/?=&.#%]*)?$/);
/** Lien d'une section : page de la boutique, ancre, https, téléphone ou email. Aucun autre protocole. */
const link = z.string().max(500).regex(/^$|^\/(?!\/)[\w\-/?=&.#%~+]*$|^#[\w-]+$|^https:\/\/[^\s"'<>\\]+$|^tel:[+\d ]+$|^mailto:[^\s"'<>?&]+@[^\s"'<>?&]+$/i);
/** Image : notre stockage ou les images neutres de la bibliothèque. Sans guillemet ni parenthèse, car utilisée dans url(). */
const image = z.string().max(500).regex(/^[^"'()\\\s]*$/).refine((s) => s === "" || s.startsWith("/tabula/") || s.startsWith(`${process.env.AWS_ENDPOINT_URL_S3}/`));

const Node: z.ZodType<TNode> = z.lazy(() => z.object({
  t: z.enum(["box", "grid", "p", "h", "btn", "img", "ico", "hr", "form", "products", "product", "cats", "posts", "promo", "reviews", "marquee", "acc", "item", "head", "chev", "body", "tabs", "menu", "tab", "panels", "panel"]),
  c: z.string().max(300).regex(/^[\w -]*$/), g: z.enum(["section", "span", "a", "h1", "h2", "h3", "h4", "h5", "h6"]), n: str(120), i: z.string().max(60).regex(/^[\w-]*$/),
  x: str(3000), h: link, s: image, a: str(200), d: z.string().max(6000).regex(/^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s-]*$/),
  f: z.literal(1), w: z.literal(1), off: z.literal(1),
  o: z.object({ kind: z.enum(["contact", "newsletter"]), promo: z.union([z.literal(""), z.uuid()]), show: z.enum(["count", "code"]), feed: z.enum(["products", "promo", "reviews"]), speed: z.enum(["lent", "normal", "rapide"]), count: z.number().int().min(1).max(24), cols: z.array(z.number().int().min(1).max(6)).length(3), carousel: z.boolean(), source: z.enum(["recent", "best", "sale", "auto"]), filters: z.boolean(), reverse: z.boolean(), slug: str(80), category: str(120), style: z.enum(["simple", "card", "overlay", "row", "photo", "list"]), ratio: z.string().regex(/^\d{1,2}\/\d{1,2}$/), more: z.boolean(), sort: z.boolean(), total: z.boolean(), excerpt: z.boolean() }).partial().strict(),
  k: z.array(Node).max(60),
}).partial().required({ t: true }).strict()) as z.ZodType<TNode>;

const count = (n: TNode): number => 1 + (n.k ?? []).reduce((s, c) => s + count(c), 0);
const base = { id: z.string().regex(/^[\w-]{1,40}$/), enabled: z.boolean() };
const SectionIn: z.ZodType<Section> = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("tabula"), block: z.string().regex(/^[a-z0-9-]{2,60}$/), name: str(120), tree: Node.refine((t) => count(t) <= 500) }).strict(),
  z.object({ ...base, type: z.literal("core"), part: z.string().regex(/^[a-z]{2,30}$/), bare: z.boolean().optional() }).strict(),
  z.object({ ...base, type: z.literal("hero"), eyebrow: str(80), title: str(120), text: str(400), ctaLabel: str(40), ctaHref: href, secondaryLabel: str(40), secondaryHref: href, productSlug: str(80) }).strict(),
  z.object({ ...base, type: z.literal("trust"), items: z.array(str(80)).max(6) }).strict(),
  z.object({ ...base, type: z.literal("categories"), title: str(120) }).strict(),
  z.object({ ...base, type: z.literal("products"), title: str(120), tabs: z.boolean(), limit: z.number().int().min(1).max(24) }).strict(),
  z.object({ ...base, type: z.literal("banner"), title: str(120), text: str(400), ctaLabel: str(40), ctaHref: href }).strict(),
  z.object({ ...base, type: z.literal("posts"), title: str(120) }).strict(),
  z.object({ ...base, type: z.literal("newsletter"), title: str(120), text: str(400) }).strict(),
  z.object({ ...base, type: z.literal("featured"), title: str(120), text: str(400), productSlug: str(80) }).strict(),
  z.object({ ...base, type: z.literal("imageText"), title: str(120), text: str(600), productSlug: str(80), ctaLabel: str(40), ctaHref: href, reverse: z.boolean() }).strict(),
  z.object({ ...base, type: z.literal("richtext"), title: str(120), text: str(1200) }).strict(),
  z.object({ ...base, type: z.literal("faq"), title: str(120), items: z.array(z.object({ q: str(200), a: str(800) }).strict()).max(12) }).strict(),
]);
export const SectionsIn = z.array(SectionIn).max(40);

const color = z.string().regex(/^#[0-9a-f]{6}$/i);
export const ThemeIn = z.object({
  colors: z.object({ ink: color, bg: color, accent: color, accentDeep: color, accentSoft: color, night: color, onNight: color }).strict(), headingFont: z.enum(["serif", "sans"]),
  style: z.object({ mode: z.enum(["light", "contraste", "sombre"]), radius: z.enum(["aucun", "doux", "rond"]), typo: z.enum(["geometrique", "moderne", "epure", "affiche", "editorial"]).optional() }).strict().optional(),
  shop: z.object({ look: z.literal("tabula"), menu: z.array(z.object({ label: str(30).min(1), href: link.min(1) }).strict()).max(8), header: z.enum(["flottant", "plein", "transparent"]), announce: str(300), announceHref: href, announceMove: z.boolean(), drawer: z.boolean(), card: z.enum(["complet", "simple", "card", "overlay"]), hover: z.boolean() }).partial().strict().optional(),
}).strict();

/** Nombre de textes d'exemple encore visibles : ils empêchent la mise en ligne. */
export const reviewCount = (sections: Section[]) => sections.reduce((n, s) => n + (s.type === "tabula" && s.enabled ? toReview(s.tree).length : 0), 0);
