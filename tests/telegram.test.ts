import { describe, expect, it } from "vitest";
import { ALERTS, findChat, formatAlert, maskEmails } from "../src/lib/telegram";

const T = 1_800_000_000, code = `${T.toString(36)}-${"a".repeat(32)}`, none = { ids: [], people: [] };
const awa = { id: 7, first_name: "Awa" };
const msg = (text: string, chat: object) => ({ update_id: 1, message: { date: T, text, chat, from: awa } });
const added = (id: number, more: object = {}, date = T + 5) => ({ update_id: 2, my_chat_member: { date, chat: { id, type: "channel", title: `Canal ${id}` }, from: awa, new_chat_member: { status: "administrator", can_post_messages: true, ...more } } });

describe("connexion d'une conversation", () => {
  it("compte et groupe : seulement avec le bon code", () => {
    expect(findChat([msg(`/start ${code}`, { id: 7, type: "private", first_name: "Awa" })], "private", code, none)).toMatchObject({ id: "7", name: "Awa", type: "private", by: "7", sure: true });
    expect(findChat([msg(`/start@ccom_bot ${code}`, { id: -100, type: "supergroup", title: "Équipe" })], "group", code, none)).toMatchObject({ id: "-100", name: "Équipe", type: "group", sure: true });
    expect(findChat([msg("/start", { id: 7, type: "private" }), msg(`/start ${code}x`, { id: 8, type: "private" })], "private", code, none)).toBeNull();
    expect(findChat([msg("/start undefined", { id: 7, type: "private" })], "private", "undefined", none)).toBeNull();
  });
  it("canal : reconnu à l'ajout du bot, sûr seulement si l'auteur est déjà connu", () => {
    expect(findChat([added(-1)], "channel", code, none)).toMatchObject({ id: "-1", name: "Canal -1", sure: false, byName: "Awa" });
    expect(findChat([added(-1)], "channel", code, { ids: [], people: ["7"] })?.sure).toBe(true);
  });
  it("canal : ignore les ajouts anciens, sans droit de publier, déjà connectés, et les messages illisibles", () => {
    expect(findChat([added(-1, {}, T - 1), added(-2, { can_post_messages: false }), added(-3, { status: "left" }), added(-4), null, { message: 3 }], "channel", code, { ids: ["-4"], people: [] })).toBeNull();
    expect(findChat([added(-1), added(-2)], "channel", code, { ids: ["-1"], people: [] })?.id).toBe("-2");
  });
});

describe("textes", () => {
  it("dit ce qui se passe, la suite et quoi faire", () => {
    const down = formatAlert(ALERTS.providerDown("SebPay", "Injoignable", ["SasPay", "GeniusPay"]), new Date("2026-12-29T17:00:00Z"));
    expect(down).toContain("🔴 SebPay est en panne");
    expect(down).toContain("SasPay, puis GeniusPay");
    expect(down).toContain("18:00");
    expect(ALERTS.providerDown("SebPay", "x", []).title).toBe("Plus aucun paiement en ligne");
  });
  it("masque les adresses email", () => expect(maskEmails("awa.n@exemple.com")).toBe("a…@exemple.com"));
});
