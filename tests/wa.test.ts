import { expect, it } from "vitest";
import { orderText, waLink } from "@/lib/wa";

const o = { customer: { firstName: "Awa", lastName: "Ndongo", phone: "+237690112233" }, city: "Douala", neighborhood: "Bonapriso", landmark: "", shipping: 1000, discount: 500, cur: { code: "XAF", rate: 1 },
  lines: [{ name: "Tasse", variant: "Standard", quantity: 2, unitPrice: 5000 }, { name: "Plat", variant: "Petit", quantity: 1, unitPrice: 3000 }] };

it("écrit la commande au format WhatsApp convenu", () => {
  expect(orderText(o)).toBe("Nom client: Awa Ndongo\nProduit : Tasse + Plat (Petit)\nQuantite : 2 + 1\nLivraison : 1 000 FCFA\nMontant total : 13 500 FCFA\nLieu de livraison: Douala, Bonapriso\nTéléphone : +237 690 11 22 33");
  expect(orderText({ ...o, shipping: 0 })).toContain("Livraison : Offerte\nMontant total : 12 500 FCFA");
});
it("garde les retours à la ligne et laisse choisir le contact sans numéro", () => expect(waLink("", "a\nb")).toBe("https://wa.me/?text=a%0Ab"));
