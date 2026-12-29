import { expect, it } from "vitest";
import { customers } from "@/lib/crm";
import { doualaIso } from "@/lib/format";
import { readPeriod } from "@/lib/period";
import { toCsv } from "@/lib/report";
import type { Order } from "@/lib/types";

const o = (number: string, phone: string, placedAt: string, paid: boolean, archived = false) => ({ number, placedAt, paymentStatus: paid ? "paid" : "unpaid", total: 1000, archived, city: "Douala", customer: { firstName: "Awa", lastName: "N", phone } }) as Order;

it("regroupe les clients par téléphone et les classe", () => {
  const list = customers([o("1", "+237 690000001", "2026-12-01", true), o("2", "+237690000001", "2026-12-20", true), o("3", "+237690000002", "2026-01-05", true), o("4", "", "2026-12-02", false), o("5", "+237690000001", "2026-12-21", true, true)], "2026-12-28");
  expect(list.map((c) => [c.key, c.orders.length, c.spent, c.segment])).toEqual([["237690000001", 2, 2000, "fidele"], ["237690000002", 1, 1000, "relancer"], ["4", 1, 0, "inactif"]]);
});
it("lit la période à l'heure de Douala", () => {
  expect(readPeriod(undefined, "2027-01-01")).toMatchObject({ from: "2027-01-01", to: "2028-01-01" });
  expect(readPeriod("2026-12")).toMatchObject({ from: "2026-12-01", to: "2027-01-01" });
  expect(doualaIso(new Date("2026-12-31T23:30:00Z")).slice(0, 10)).toBe("2027-01-01");
});
it("neutralise les formules dans un export", () => expect(toCsv([["=1+1", "a;b", -5]])).toBe("\uFEFF'=1+1;\"a;b\";-5"));
