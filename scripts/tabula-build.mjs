// Compile la bibliothèque Tabula (vendor/) en sections natives. À relancer seulement si vendor/ change : npm run tabula
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { lucide, names, toPath } from "./lucide.mjs";

const SRC = new URL("../vendor/tabula-ecommerce/", import.meta.url);
const read = (p) => readFileSync(new URL(p, SRC), "utf8");
const json = (p) => JSON.parse(read(p));
const out = (p) => new URL(`../${p}`, import.meta.url);

/* ───────────── Styles ───────────── */

const unknown = new Set();
/** Jetons de la charte (%%r_xl%%) et variables ({{var:tb-ink}}) → variables CSS. L'unité est portée par la variable. */
const css = (s) => String(s).replace(/%%(\w+)%%(?:px|em|rem)?/g, (_, k) => `var(--tb-${k.replaceAll("_", "-")})`).replace(/\{\{var:([\w-]+)\}\}/g, "var(--$1)");

function val(v) {
  if (v === null || v === undefined) return "";
  if (typeof v !== "object") return css(v);
  const x = v.value;
  switch (v.$$type) {
    case "size": return x.unit === "custom" ? css(x.size) : x.unit === "auto" ? "auto" : String(x.size).includes("%%") ? css(x.size) : `${x.size}${x.size === 0 && !["s", "ms", "deg"].includes(x.unit) ? "" : x.unit}`;
    case "string": case "number": case "color": case "global-color-variable": case "span": return css(x);
    case "global-font-variable": return css(x);
    default: unknown.add(`valeur ${v.$$type}`); return "";
  }
}

const fn = (f) => {
  const v = f.value, xyz = (k) => ["x", "y", "z"].map((a) => val(v[a]) || k);
  if (f.$$type === "transform-scale") return `scale(${xyz(1).slice(0, 2).join(",")})`;
  if (f.$$type === "transform-rotate") return `rotate(${xyz("0deg")[2]})`;
  if (f.$$type === "transform-move") return `translate(${xyz(0).slice(0, 2).join(",")})`;
  unknown.add(f.$$type); return "";
};
const stops = (s) => s.value.map((c) => `${val(c.value.color)} ${val(c.value.offset)}%`).join(",");

/** `bg` reçoit l'image de fond : elle devient modifiable (variable --tb-img posée sur l'élément). */
function background(v, bg) {
  const o = [], layers = v["background-overlay"]?.value ?? [];
  if (v.color) o.push(["background-color", val(v.color)]);
  if (layers.length) {
    const img = [], size = [], pos = [], rep = [];
    for (const l of layers) {
      const g = l.value;
      if (l.$$type === "background-image-overlay") {
        bg.src = g.image.value.src.value.url.value;
        img.push("var(--tb-img)"); size.push(val(g.size) || "cover"); pos.push(val(g.position) || "center"); rep.push(val(g.repeat) || "no-repeat");
      } else if (l.$$type === "background-gradient-overlay") {
        img.push(val(g.type) === "radial" ? `radial-gradient(circle at ${val(g.positions) || "center"},${stops(g.stops)})` : `linear-gradient(${val(g.angle) || 180}deg,${stops(g.stops)})`);
        size.push("auto"); pos.push("0 0"); rep.push("no-repeat");
      } else unknown.add(l.$$type);
    }
    o.push(["background-image", img.join(",")], ["background-size", size.join(",")], ["background-position", pos.join(",")], ["background-repeat", rep.join(",")]);
  }
  if (v.clip) o.push(["background-clip", val(v.clip)], ["-webkit-background-clip", val(v.clip)]);
  return o;
}

function decl(p, v, bg) {
  if (v === null) return [];
  const x = v.value, sides = (name) => Object.entries(x).filter(([, s]) => s).map(([k, s]) => [name(k), val(s)]);
  switch (v.$$type) {
    case "dimensions": return sides((k) => `${p}-${k}`);
    case "border-width-v2": return sides((k) => `border-${k}-width`);
    case "border-radius-v2": return sides((k) => `border-${k}-radius`);
    case "flex": return [["flex-grow", x.flexGrow], ["flex-shrink", x.flexShrink], ["flex-basis", x.flexBasis]].filter(([, s]) => s).map(([k, s]) => [k, val(s)]);
    case "background": return background(x, bg);
    case "box-shadow": return [[p, x.map(({ value: s }) => [s.position && val(s.position), val(s.hOffset), val(s.vOffset), val(s.blur), val(s.spread), val(s.color)].filter(Boolean).join(" ")).join(",")]];
    case "backdrop-filter": case "filter": { const f = x.map(({ value: s }) => `${val(s.func)}(${val(s.args.value.size)})`).join(" "); return [[p, f], [`-webkit-${p}`, f]]; }
    case "transform": return [[p, x["transform-functions"].value.map(fn).join(" ")]];
    case "transition": return [[p, x.map(({ value: s }) => `${val(s.selection.value.value)} ${val(s.size)}`).join(",")]];
    case "layout-direction": return [["row-gap", val(x.row)], ["column-gap", val(x.column)]].filter(([, s]) => s);
    default: return [[p, val(v)]];
  }
}

const MEDIA = { tablet: "@media(max-width:1024px)", mobile: "@media(max-width:767px)" };
/** Ordre Elementor : ordinateur, tablette, mobile, pour que le plus étroit l'emporte. */
function rule(selector, variants, bg = {}) {
  const by = { desktop: "", tablet: "", mobile: "" };
  for (const v of variants) {
    if (v.custom_css) unknown.add("custom_css");
    const body = Object.entries(v.props).flatMap(([p, x]) => decl(p, x, bg)).filter(([, x]) => x !== "").map(([k, x]) => `${k}:${x}`).join(";");
    if (body) by[v.meta.breakpoint ?? "desktop"] += `${selector}${v.meta.state ? `:${v.meta.state}` : ""}{${body}}`;
  }
  return by;
}
const flat = (parts) => ["desktop", "tablet", "mobile"].map((b) => { const c = parts.map((p) => p[b]).join(""); return c && MEDIA[b] ? `${MEDIA[b]}{${c}}` : c; }).join("");

/* ───────────── Arbre ───────────── */

const TYPES = { "e-flexbox": "box", "e-grid": "grid", "e-accordion": "acc", "e-accordion-item": "item", "e-accordion-item-header": "head", "e-accordion-item-title": "box", "e-accordion-item-icon": "chev", "e-accordion-item-content": "body",
  "e-tabs": "tabs", "e-tabs-menu": "menu", "e-tab": "tab", "e-tabs-content-area": "panels", "e-tab-content": "panel" };
const PAGES = { boutique: "/shop", home: "/", blog: "/blog", "a-propos": "/a-propos", contact: "/contact", livraison: "/livraison", faq: "/faq", cgv: "/cgv", mentions: "/mentions-legales", confidentialite: "/confidentialite",
  "mieux-notes": "/shop", nouveautes: "/shop", "meilleures-ventes": "/shop", produit: "/shop" };
const BRANDS = { "fab fa-instagram": "brand-instagram", "fab fa-facebook-f": "brand-facebook", "fab fa-whatsapp": "brand-whatsapp" };

/**
 * Textes d'exemple qui affirment un fait : chiffre, avis, garantie, délai, prix, origine.
 * Marqués `w`, ils bloquent la mise en ligne tant que le commerçant ne les a pas remplacés ou confirmés.
 */
const CLAIM = /\d|«|“|€|%|★|avis\b|not[ée]e?s?\b|gratuit|offert|garanti|rembours|satisfait|certifi|label|bio\b|naturel|fabriqu|artisan|france|europ|lyon|local|recycl|responsable|durable|éthique|sans risque|sécuris|paypal|visa|colissimo|relais|express|dermato|testé|prouvé|clinique|médaille|prix\b|presse|depuis|millier|clients? (?:heureux|satisf)|meilleur|n°|exclusi|limité/i;
const NEUTRAL = /^(?:0?\d|404|\d\.|étape \d|question fréquente n°\d.*|témoignage.*)$/i;

const url = (u) => {
  const m = /^https:\/\/tabula\.placeholder\/(img|icon|page)\/(.+)$/.exec(u ?? "");
  if (!m) return /^(tel:|mailto:)/.test(u ?? "") ? "/contact" : "";
  if (m[1] === "page") return m[2].startsWith("anchor-") ? `#${m[2].slice(7)}` : (PAGES[m[2]] ?? "/");
  return m[1] === "img" ? `/tabula/${m[2].replace(/\.png$/, ".webp")}` : `icon:${m[2].replace(/\.svg$/, "")}`;
};
const images = new Set();
/** Consignes de rédaction laissées par la bibliothèque : jamais publiables telles quelles. */
const HINT = /^(racontez|ajoutez|décrivez|expliquez|présentez|indiquez|précisez|écrivez|utilisez|remplacez|montrez|rappelez|listez|donnez)\b/i;

function compile(id, elements) {
  let n = 0;
  const styles = [], cat = index.get(id)?.cat ?? "";
  const node = (e) => {
    const s = e.settings, kind = e.widgetType ?? e.elType, bg = {};
    const c = (s.classes?.value ?? []).filter((x) => !x.startsWith("{{") ? e.styles?.[x] : true).map((x) => {
      if (x.startsWith("{{")) return x.slice(8, -2);
      const name = `${id}-${(++n).toString(36)}`;
      styles.push(rule(`.tb .${name}`, e.styles[x].variants, bg));
      return name;
    }).join(" ");
    const o = { t: TYPES[kind], ...(c && { c }) };
    if (bg.src) { o.s = url(bg.src); images.add(o.s); }
    const tag = s.tag?.value, link = s.link?.value?.destination?.value;
    if (link) o.h = url(link);
    if (s._cssid) o.i = s._cssid.value;
    const text = (key, t) => {
      o.t = t; o.x = (s[key]?.value ?? "").replaceAll("&nbsp;", "\u00a0").replaceAll("&amp;", "&");
      if (o.x.includes("<")) o.x = o.x.replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "");
      if (!NEUTRAL.test(o.x) && (CLAIM.test(o.x) || HINT.test(o.x) || (cat === "testimonials" && t === "p"))) o.w = 1;
    };
    if (kind === "e-paragraph") text("paragraph", "p");
    else if (kind === "e-heading") text("title", "h");
    else if (kind === "e-button") text("text", "btn");
    else if (kind === "e-divider") o.t = "hr";
    else if (kind === "e-image") {
      const src = s.image?.value?.src?.value;
      o.t = "img"; o.s = url(src?.url?.value); o.a = src?.alt?.value ?? "";
      if (o.s.startsWith("icon:")) { o.t = "ico"; o.d = toPath(read(`assets/icons/${o.s.slice(5)}.svg`)); delete o.s; delete o.a; } else images.add(o.s);
    } else if (kind === "icon") {
      const v = s.selected_icon.value;
      o.t = "ico"; if (BRANDS[v]) o.f = 1; o.d = BRANDS[v] ? toPath(read(`assets/icons/${BRANDS[v]}.svg`)) : lucide(v.replace(/^tbi tbi-/, ""));
      const name = `${id}-${(++n).toString(36)}`;
      const px = (z) => (z?.size ? `width:${z.size}${z.unit};height:${z.size}${z.unit}` : "");
      const m = s._margin, color = s.primary_color && s.primary_color !== "currentColor" ? `;color:${css(s.primary_color)}` : "";
      styles.push({ desktop: `.tb .${name}{${px(s.size)}${color}${m ? `;margin:${["top", "right", "bottom", "left"].map((k) => `${m[k] || 0}${m.unit}`).join(" ")}` : ""}${s._flex_align_self ? `;align-self:${s._flex_align_self}` : ""}${s.align === "center" ? ";margin-inline:auto" : ""}}`, tablet: "", mobile: s.size_mobile?.size ? `.tb .${name}{${px(s.size_mobile)}}` : "" });
      o.c = [c, name].filter(Boolean).join(" ");
    } else if (kind === "wpforms") { o.t = "form"; o.o = { kind: s.form_id.includes("newsletter") ? "newsletter" : "contact" }; }
    else if (kind.startsWith("tabula-")) {
      o.t = { "tabula-products": "products", "tabula-product-cats": "cats", "tabula-product": "product", "tabula-posts": "posts" }[kind];
      const num = (k, d) => Number(s[k] || d), look = { ...(s.style && { style: s.style }), ...(s.ratio && { ratio: s.ratio }), ...(s.more === "yes" && { more: true }), ...(s.sort === "yes" && { sort: true }), ...(s.show_count === "yes" && { total: true }), ...(s.show_excerpt === "yes" && { excerpt: true }) };
      if (o.t !== "product") o.o = { ...look, count: num("count", 4), cols: [num("columns", 4), num("columns_tablet", 2), num("columns_mobile", 1)], ...(s.layout === "carousel" && { carousel: true }), ...(s.source && { source: s.source === "rated" || s.source === "featured" ? "best" : s.source }), ...(s.filters && { filters: true }) };
      else o.o = { reverse: s.side === "left" };
    } else if (!o.t) unknown.add(`élément ${kind}`);
    if (tag && !["div", "span", "p", "button"].includes(tag)) o.g = tag;
    else if (tag === "span") o.g = "span";
    // Animation d'arrivée : au chargement pour le haut de page, au défilement ailleurs ; `tb-d1` à `tb-d6` décalent les voisins.
    const anim = e.interactions?.items?.[0]?.value;
    if (anim) {
      const a = anim.animation.value, late = Math.min(6, Math.round((a.timing_config?.value?.delay?.value?.size ?? 0) / 90));
      o.c = [o.c, anim.trigger.value === "load" ? "tb-load" : "tb-in", a.effect.value === "scale" && "tb-pop", late > 0 && `tb-d${late}`].filter(Boolean).join(" ");
    }
    if (e.editor_settings?.title) o.n = e.editor_settings.title.replace(/ · svg$/, "");
    if (e.elements.length && !["chev"].includes(o.t)) o.k = e.elements.map(node);
    return o;
  };
  return { tree: elements.map(node), css: flat(styles) };
}

/* ───────────── Sorties ───────────── */

const list = json("library/blocks.json");
const index = new Map(list.map((b) => [b.id, b]));
const blocks = {};
for (const f of readdirSync(new URL("library/blocks/", SRC))) {
  const id = f.slice(0, -5), { tree, css: c } = compile(id, json(`library/blocks/${f}`));
  if (tree.length !== 1) throw new Error(`${id} : une seule racine attendue`);
  blocks[id] = { tree: tree[0], css: c };
}
const pages = {};
for (const f of readdirSync(new URL("library/base/", SRC))) {
  const page = f.slice(0, -5);
  pages[page] = json(`library/base/${f}`).map((e, i) => {
    const id = `page-${page}-${i + 1}`, { tree, css: c } = compile(id, [e]);
    blocks[id] = { tree: tree[0], css: c };
    return id;
  });
}
// Pages légales et d'aide du modèle, écrites pour la France : remplacées par src/data/pages.ts.
for (const page of ["livraison", "faq", "cgv", "mentions", "confidentialite"]) { for (const id of pages[page]) if (!index.has(id)) delete blocks[id]; delete pages[page]; }
for (const [page, at, id] of [["accueil", 4, "maison-presentation"], ["a-propos", 3, "maison-resultats"]]) { delete blocks[pages[page][at]]; pages[page][at] = id; }

const seen = new Set();
const cats = [...read("includes/class-library.php").matchAll(/^\s*'([a-z-]+)'\s*=>\s*__\( '((?:[^'\\]|\\.)+)', 'tabula' \)/gm)].map((m) => [m[1], m[2].replaceAll("\\'", "'")]).filter(([k]) => list.some((b) => b.cat === k) && !seen.has(k) && seen.add(k));
const classes = json("library/design/classes.json").map((c) => [c.label, rule(`.tb .${c.label}`, c.variants)]).reverse(); // la bibliothèque liste la classe prioritaire en premier
const index2 = list.map(({ id, cat, title, tags, tone, level, header }) => ({ id, cat, title, tags: Array.isArray(tags) ? tags.join(" ") : (tags ?? ""), tone, level, ...(header && { header }) }));

mkdirSync(out("src/tabula/"), { recursive: true });
mkdirSync(out("public/tabula/thumbs/"), { recursive: true });
writeFileSync(out("src/tabula/library.json"), JSON.stringify({ cats, index: index2, pages, classes, blocks }));
for (const { id } of list) copyFileSync(new URL(`assets/thumbs/block-${id}.webp`, SRC), out(`public/tabula/thumbs/${id}.webp`));
for (const i of [...images].filter((x) => x.startsWith("/tabula/"))) await sharp(new URL(`assets/img/${i.slice(8).replace(".webp", ".png")}`, SRC).pathname.replaceAll("%20", " ")).webp({ quality: 80 }).toFile(out(`public${i}`).pathname.replaceAll("%20", " "));
writeFileSync(out("public/tabula/icons.json"), JSON.stringify(Object.fromEntries(names.map((k) => [k, lucide(k)]))));

/* ───────────── Icônes de l'interface ───────────── */

const UI = {
  dashboard: "layout-dashboard", home: "house", box: "package", stock: "boxes", orders: "shopping-bag", tag: "tag", users: "users", truck: "truck", wallet: "wallet", file: "file-text", pen: "pen-square", edit: "pencil", layout: "layout-template",
  settings: "settings", shield: "shield-check", store: "store", globe: "globe", search: "search", bell: "bell", inbox: "inbox", chevron: "chevron-down", chevronRight: "chevron-right", chevronLeft: "chevron-left", updown: "chevrons-up-down",
  plus: "plus", dots: "ellipsis", download: "download", upload: "upload", calendar: "calendar", cart: "shopping-cart", user: "user", check: "check", x: "x", arrowRight: "arrow-right", arrowLeft: "arrow-left", eye: "eye", eyeOff: "eye-off", up: "chevron-up", down: "chevron-down",
  trash: "trash-2", image: "image", phone: "phone", cash: "banknote", card: "credit-card", zap: "zap", logout: "log-out", menu: "menu", star: "star", help: "circle-help", message: "message-circle", key: "key-round", lock: "lock", refresh: "refresh-cw", clock: "clock",
  gift: "gift", pixel: "megaphone", sparkle: "sparkles", receipt: "receipt", chart: "chart-column", monitor: "monitor", mobile: "smartphone", palette: "palette", layers: "layers", copy: "copy", undo: "undo-2", redo: "redo-2", grip: "grip-vertical", external: "external-link", alert: "triangle-alert",
  info: "info", archive: "archive", history: "history", link: "link", type: "type", mail: "mail", pin: "map-pin", print: "printer", note: "notebook-text", moon: "moon", sun: "sun",
};
// Logos de marque : tracés pleins, pas au trait.
const social = { facebook: "brand-facebook", instagram: "brand-instagram", tiktok: "brand-tiktok", whatsapp: "brand-whatsapp" };
const paths = { ...Object.fromEntries(Object.entries(UI).map(([k, v]) => [k, lucide(v)])), ...Object.fromEntries(Object.entries(social).map(([k, v]) => [k, toPath(read(`assets/icons/${v}.svg`))])) };
writeFileSync(out("src/components/ui/icon-paths.ts"), `// Généré par scripts/tabula-build.mjs. Tracés Lucide (licence ISC).\nexport const ICONS = ${JSON.stringify(paths, null, 1)};\n`);

if (unknown.size) throw new Error(`Formats Tabula non pris en charge : ${[...unknown].join(", ")}`);
const size = (o) => `${Math.round(JSON.stringify(o).length / 1024)} Ko`;
console.log(`${Object.keys(blocks).length} sections (${size(blocks)}), ${classes.length} classes, ${cats.length} catégories, ${Object.keys(paths).length} icônes d'interface.`);
