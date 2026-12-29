import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addNode, blankSection, ELEMENTS, moveNode, swapClass } from "@/lib/elements";
import { at } from "@/lib/tabula";
import { applyTheme, THEMES } from "@/lib/themes";
import { SectionsIn, ThemeIn } from "@/server/sections";

const lib = JSON.parse(readFileSync("src/tabula/library.json", "utf8"));

describe("éléments libres", () => {
  it("chaque élément ajouté passe la validation du serveur", () => {
    for (const [k, e] of Object.entries(ELEMENTS)) {
      const { tree, path } = addNode(blankSection(), "", e.make());
      expect(at(tree, path)?.t, k).toBe(e.make().t);
      expect(path.startsWith("0.0."), k).toBe(true);
      expect(SectionsIn.safeParse([{ id: "a", type: "tabula", enabled: true, block: "libre", name: "Section libre", tree }]).success, k).toBe(true);
    }
  });
  it("ajoute après un texte, et hors d'un accordéon", () => {
    const a = addNode(blankSection(), "", ELEMENTS.questions!.make());
    expect(addNode(a.tree, `${a.path}.0.0`, ELEMENTS.texte!.make()).path).toBe("0.0.2");
    expect(addNode(a.tree, "0.0.0", ELEMENTS.texte!.make()).path).toBe("0.0.1");
  });
  it("pose tous les éléments à la suite, sans les emboîter", () => {
    let r = { tree: blankSection(), path: "" };
    Object.values(ELEMENTS).forEach((e, i) => { r = addNode(r.tree, r.path, e.make()); expect(r.path).toBe(`0.0.${i + 1}`); });
  });
  it("déplace un élément et s'arrête au bord", () => {
    const { tree } = addNode(blankSection(), "", ELEMENTS.texte!.make());
    expect(at(moveNode(tree, "0.0.1", -1)!.tree, "0.0.0")?.t).toBe("p");
    expect(moveNode(tree, "0.0.0", -1)).toBeNull();
  });
  it("change le fond sans toucher au reste", () => expect(swapClass("tb-section tb-bg-surface", ["tb-bg-surface", "tb-bg-contrast"], "tb-bg-contrast")).toBe("tb-section tb-bg-contrast"));
});

describe("thèmes", () => {
  it("chaque thème est valide et ses sections existent, avec un aperçu", () => {
    for (const t of THEMES) {
      expect(ThemeIn.safeParse(applyTheme(t)).success, t.id).toBe(true);
      expect(new Set(t.home).size, t.id).toBe(t.home.length);
      for (const id of t.home) expect(lib.blocks[id], `${t.id} : ${id}`).toBeTruthy();
    }
  });
  it("garde le menu et l'annonce en changeant de thème", () => expect(applyTheme(THEMES[0]!, { announce: "Bonjour", header: "flottant" }).shop).toMatchObject({ announce: "Bonjour", header: "plein" }));
});
