import { describe, expect, it } from "vitest";
import { bestPromo, countdown, currentPromo, type Promo, promoAmount, promoState, seasons } from "@/lib/promo";

const p = (x: Partial<Promo> = {}): Promo => ({ id: "a", name: "A", code: null, kind: "percent", value: 10, category: "", minSubtotal: 0, startsAt: "2026-11-27T00:00:00+01:00", endsAt: "2026-11-30T23:59:00+01:00", maxUses: null, used: 0, oncePerCustomer: false, active: true, banner: false, config: {}, title: "", message: "", ...x });
const lines = [{ sku: "TASSE", productSlug: "tasse", price: 4500, qty: 2, category: "vaisselle" }, { sku: "LAMPE", productSlug: "lampe", price: 42000, qty: 1, category: "lumiere/lampes" }];
const during = Date.parse("2026-11-28T12:00:00+01:00");

describe("promotions", () => {
  it("n'est active qu'entre ses dates, et pas au-delà de son nombre d'utilisations", () => {
    expect(promoState(p(), Date.parse("2026-11-26T23:59:59+01:00"))).toBe("planned");
    expect(promoState(p(), during)).toBe("live");
    expect(promoState(p(), Date.parse("2026-11-30T23:59:00+01:00"))).toBe("ended");
    expect(promoState(p({ active: false }), during)).toBe("paused");
    expect(promoState(p({ maxUses: 3, used: 3 }), during)).toBe("full");
  });
  it("calcule la remise sur les seuls articles concernés, sans dépasser ce qui est dû", () => {
    expect(promoAmount(p(), lines, 1500)).toBe(5100);
    expect(promoAmount(p({ category: "lumiere" }), lines, 1500)).toBe(4200);
    expect(promoAmount(p({ category: "lum" }), lines, 1500)).toBe(0);
    expect(promoAmount(p({ kind: "amount", value: 99999, category: "vaisselle" }), lines, 1500)).toBe(9000);
    expect(promoAmount(p({ kind: "shipping" }), lines, 1500)).toBe(1500);
    expect(promoAmount(p({ minSubtotal: 60000 }), lines, 1500)).toBe(0);
  });
  it("ne cumule pas : garde la plus avantageuse, ignore les terminées", () => {
    const list = [p(), p({ id: "b", kind: "amount", value: 8000 }), p({ id: "c", value: 90, endsAt: "2026-11-27T10:00:00+01:00" })];
    expect(bestPromo(list, lines, 1500, during)).toMatchObject({ promo: { id: "b" }, amount: 8000 });
    expect(bestPromo([], lines, 1500, during)).toBeNull();
  });
  it("montre celle qui se termine le plus tôt, jamais une promotion à venir", () => {
    const list = [p({ id: "sans-fin", endsAt: null }), p({ id: "bientot", endsAt: "2026-11-29T00:00:00+01:00" }), p({ id: "demain", startsAt: "2026-11-29T00:00:00+01:00" })];
    expect(currentPromo(list, during)?.id).toBe("bientot");
    expect(currentPromo(list, during, "demain")).toBeUndefined();
  });
  it("place le Black Friday au bon vendredi et passe à l'année suivante une fois terminé", () => {
    const bf = (d: string) => seasons(d).find((s) => s.id === "black-friday")!;
    expect(bf("2026-06-01")).toMatchObject({ from: "2026-11-27T00:00", to: "2026-11-30T23:59" });
    expect(bf("2026-12-29").from).toBe("2027-11-26T00:00");
    expect(bf("2024-01-05").from).toBe("2024-11-29T00:00");
  });
  it("découpe le temps restant", () => expect(countdown(((26 * 60 + 3) * 60 + 4) * 1000).map(([, n]) => n)).toEqual([1, 2, 3, 4]));

  it("pack, lot, dégressif et offert : les unités les plus chères d'abord, le reste au prix normal", () => {
    const l = (qty: number) => [{ ...lines[0]!, qty }];
    const pack = p({ kind: "pack", value: 45000, config: { items: [{ slug: "tasse", qty: 1 }, { slug: "lampe", qty: 1 }] } });
    expect(promoAmount(pack, lines, 0)).toBe(1500);
    expect(promoAmount(pack, l(3), 0)).toBe(0);
    expect(promoAmount(p({ kind: "lot", value: 10000, config: { qty: 3 } }), l(7), 0)).toBe(7000);
    expect(promoAmount(p({ kind: "lot", value: 10000, config: { qty: 3 } }), l(2), 0)).toBe(0);
    const tiers = p({ kind: "tiers", value: 0, config: { tiers: [{ qty: 2, percent: 5 }, { qty: 3, percent: 10 }] } });
    expect([1, 2, 3].map((n) => promoAmount(tiers, l(n), 0))).toEqual([0, 450, 1350]);
    const bogo = p({ kind: "bogo", value: 0, config: { buy: 2, free: 1 } });
    expect(promoAmount(bogo, l(3), 0)).toBe(4500);
    expect(promoAmount(bogo, lines, 0)).toBe(4500);
    expect(promoAmount({ ...bogo, config: { ...bogo.config, slugs: ["lampe"] } }, lines, 0)).toBe(0);
  });
  it("le cadeau s'ajoute dès le montant, seulement s'il est en stock", () => {
    const gift = p({ kind: "gift", value: 0, minSubtotal: 40000, config: { gift: "TASSE" } }), find = (available: number) => () => ({ ...lines[0]!, qty: 1, available });
    expect(bestPromo([gift], [lines[1]!], 0, during, find(1))).toMatchObject({ amount: 4500, gift: "TASSE", lines: [{ sku: "LAMPE" }, { sku: "TASSE", qty: 1 }] });
    expect(bestPromo([gift], [lines[1]!], 0, during, find(0))).toBeNull();
    expect(bestPromo([gift], [lines[0]!], 0, during, find(9))).toBeNull();
    expect(bestPromo([gift], lines, 0, during, find(2))).toBeNull();
    expect(bestPromo([gift], lines, 0, during, find(3))!.lines[0]!.qty).toBe(3);
  });
});
