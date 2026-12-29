import { describe, expect, it } from "vitest";
import { defaultSections, part, TEMPLATES, templateError } from "@/lib/templates";

describe("pages composées", () => {
  it("chaque page d'origine est valide", () => { for (const k of Object.keys(TEMPLATES)) expect(templateError(k, defaultSections(k))).toBeNull(); });
  it("refuse la perte, le masquage ou le doublon de l'élément indispensable", () => {
    expect(templateError("_commande", [])).toContain("indispensable");
    expect(templateError("_commande", [{ ...part("page"), enabled: false }])).toContain("indispensable");
    expect(templateError("_commande", [part("page"), part("page")])).toContain("double");
  });
  it("refuse un élément de page sur l'accueil ou une page libre", () => { expect(templateError("", [part("page")])).not.toBeNull(); expect(templateError("a-propos", [])).toBeNull(); });
  it("reprend l'ordre de l'ancien modèle de fiche produit", () => {
    const s = defaultSections("_produit", { sections: [{ key: "faq", enabled: false }, { key: "assure", enabled: true }, { key: "blocks", enabled: true }], addToCart: true, buyNow: true, quick: false, whatsapp: true, assure: [] });
    expect(s.map((x) => [x.id, x.enabled])).toEqual([["achat", true], ["faq", false], ["blocks", true]]);
  });
});
