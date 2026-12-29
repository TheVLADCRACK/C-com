import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTACT_MODELS, READY } from "@/lib/ready";
import { type TNode, walk } from "@/lib/tabula";

const lib = JSON.parse(readFileSync("src/tabula/library.json", "utf8")) as { cats: [string, string][]; blocks: Record<string, { tree: TNode }> };

describe("sections prêtes et pages Contact", () => {
  it("chaque page Contact existe dans la bibliothèque et contient un formulaire", () => {
    for (const [name, ids] of CONTACT_MODELS) {
      const nodes = ids.flatMap((id) => { expect(lib.blocks[id], `${name} : ${id}`).toBeDefined(); return [...walk(lib.blocks[id]!.tree)]; });
      expect(nodes.some(([n]) => n.t === "form"), name).toBe(true);
    }
  });
  it("les sections prêtes ont une catégorie connue, une vignette et un identifiant libre", () => {
    for (const r of READY) {
      expect(["bannieres", ...lib.cats.map(([k]) => k)]).toContain(r.cat);
      expect(lib.blocks[r.id]).toBeUndefined();
      expect([...walk(r.tree)].some(([n]) => n.t === "promo" || n.t === "reviews" || n.t === "marquee")).toBe(true);
      expect(readFileSync(`public/tabula/thumbs/${r.id}.webp`).length).toBeGreaterThan(500);
    }
  });
});
