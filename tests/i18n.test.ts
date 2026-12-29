import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EN } from "@/lib/en";
import { deepT, textsIn, translator } from "@/lib/i18n";
import { PAY_METHODS } from "@/lib/payment";
import { countdown } from "@/lib/promo";

const read = (dir: string) => readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f)).map((f) => `${dir}/${f}`);
const files = [...read("src/components/store"), ...read("src/app/s"), "src/server/actions/shop.ts", "src/server/orders.ts", "src/lib/promo.ts", "src/lib/format.ts"];

describe("anglais", () => {
  it("chaque texte de la boutique a sa traduction, avec les mêmes variables", () => {
    const keys = new Set([...PAY_METHODS.flatMap((m) => [m.label, m.detail]), ...countdown(0).map(([l]) => l)]);
    for (const f of files) {
      const s = readFileSync(f, "utf8");
      for (const m of s.matchAll(/(?<![\w.])(?:t|titled)\(\s*"((?:[^"\\]|\\.)*)"/g)) keys.add(JSON.parse(`"${m[1]}"`) as string);
      for (const m of s.matchAll(/(?<![\w.])t\([^()]*\?([^()]*)\)/g)) for (const q of m[1]!.matchAll(/"([^"]*[A-Za-zÀ-ÿ]{3}[^"]*)"/g)) if (!/^(paid|refunded|cancelled|name)$/.test(q[1]!)) keys.add(q[1]!);
      if (f.endsWith("orders.ts")) for (const m of s.matchAll(/error: "([^"]+)"/g)) keys.add(m[1]!);
      if (f.includes("suivi-commande")) for (const m of s.matchAll(/label: "([^"]+)"/g)) keys.add(m[1]!);
    }
    expect(keys.size).toBeGreaterThan(200);
    expect([...keys].filter((k) => !Object.hasOwn(EN, k))).toEqual([]);
    const vars = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join();
    expect(Object.entries(EN).filter(([k, v]) => vars(k) !== vars(v))).toEqual([]);
  });
  it("traduit les contenus sans toucher aux champs techniques", () => {
    const x = { slug: "Accueil", name: "Accueil", lines: [{ href: "Panier", label: "Panier" }], autre: "Inconnu" };
    expect(deepT(x, EN)).toEqual({ slug: "Accueil", name: "Home", lines: [{ href: "Panier", label: "Cart" }], autre: "Inconnu" });
    expect(textsIn(x, "/shop", "42", "Accueil")).toEqual(["Accueil", "Panier", "Inconnu"]);
    expect(translator(null)("{0} à {1}", 1, 2)).toBe("1 à 2");
  });
});
