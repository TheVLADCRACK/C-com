import { readFileSync } from "node:fs";

const php = readFileSync(new URL("../vendor/tabula-ecommerce/includes/lucide-icons.php", import.meta.url), "utf8");
const shapes = new Map([...php.matchAll(/^\t'([^']+)' => '(.*)',$/gm)].map((m) => [m[1], m[2]]));

/** Un « m » initial relatif dépendrait du tracé précédent une fois les formes réunies : on le rend absolu. */
const absolute = (d) => d.replace(/^\s*m\s*(-?[\d.]+)[\s,]*(-?[\d.]+)\s*(?=([-\d.])?)/, (_, x, y, next) => `M${x} ${y}${next ? "l" : ""}`);
const attrs = (s) => Object.fromEntries([...s.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const n = Number;

function shape(tag, a) {
  if (tag === "path") return absolute(a.d);
  if (tag === "line") return `M${a.x1} ${a.y1}L${a.x2} ${a.y2}`;
  if (tag === "circle" || tag === "ellipse") {
    const rx = n(a.r ?? a.rx), ry = n(a.r ?? a.ry);
    return `M${n(a.cx) - rx} ${a.cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0`;
  }
  if (tag === "rect") {
    const w = n(a.width), h = n(a.height), r = n(a.rx ?? a.ry ?? 0), x = n(a.x ?? 0), y = n(a.y ?? 0);
    const c = (dx, dy) => (r ? `a${r} ${r} 0 0 1 ${dx} ${dy}` : "");
    return `M${x + r} ${y}h${w - 2 * r}${c(r, r)}v${h - 2 * r}${c(-r, r)}h${-(w - 2 * r)}${c(-r, -r)}v${-(h - 2 * r)}${c(r, -r)}z`;
  }
  const pts = a.points.trim().split(/[\s,]+/);
  return `M${pts.join(" ")}${tag === "polygon" ? "z" : ""}`;
}

export const toPath = (svg) => [...svg.matchAll(/<(path|line|circle|ellipse|rect|polyline|polygon)\b([^>]*)>/g)].map((m) => shape(m[1], attrs(m[2]))).join("");
export const names = [...shapes.keys()];

/** Tracé d'une icône Lucide : nom exact de Tabula, ou nom anglais seul (les suffixes français servent à la recherche). */
export function lucide(name) {
  const near = names.filter((k) => k.startsWith(`${name}-`)).sort((a, b) => a.length - b.length);
  const key = shapes.has(name) ? name : (near.find((k) => !/-(cercle|carré)/.test(k)) ?? near[0]);
  if (!key) throw new Error(`Icône Lucide inconnue : ${name}`);
  return toPath(shapes.get(key));
}
