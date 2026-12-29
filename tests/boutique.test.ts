import { createDecipheriv, createECDH, createPublicKey, hkdfSync, verify } from "node:crypto";
import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { extraOf, missing, withCheckout } from "@/lib/checkout";
import { localTotal, mobileOf, moneyIn, toLocal } from "@/lib/countries";
import { priceOf, readProducts } from "@/lib/import";
import { type Popup, pickPopup, POPUPS } from "@/lib/popup";
import type { Promo } from "@/lib/promo";
import { readSheet } from "@/lib/sheet";
import { encryptPush, pushHost, vapidHeader, vapidKeys } from "@/lib/webpush";

describe("pays et monnaies", () => {
  it("lit un numéro selon le pays, avec ou sans indicatif", () => {
    expect(mobileOf("6 90 12 34 56")).toBe("+237690123456");
    expect(mobileOf("2 33 12 34 56")).toBeNull();
    expect(mobileOf("0803 123 4567", "NG")).toBe("+2348031234567");
    expect(mobileOf("07 12 34 56 78", "CI")).toBe("+2250712345678");
    expect(mobileOf("+234 803 123 4567", "CM")).toBe("+2348031234567");
    expect(mobileOf("00237690123456", "SN")).toBe("+237690123456");
    expect(mobileOf("12", "SN")).toBeNull();
    expect(mobileOf("+33612345678", "CM")).toBeNull();
  });
  it("garde le même montant en zone FCFA et arrondit ailleurs, total juste à l'œil", () => {
    const ngn = { code: "NGN", rate: 2.51 };
    expect(toLocal(14900, { code: "XOF", rate: 1 })).toBe(14900);
    expect(toLocal(14900, ngn)).toBe(37400);
    expect(toLocal(5, ngn)).toBe(50);
    expect(moneyIn(ngn)(0).startsWith("0")).toBe(true);
    expect(localTotal({ lines: [{ price: 14900, qty: 2 }], shipping: 1500, discount: 1000 }, ngn)).toBe(37400 * 2 + toLocal(1500, ngn) - toLocal(1000, ngn));
  });
});

describe("formulaire de commande", () => {
  const form = withCheckout({ fields: { neighborhood: "off", email: "required" } as never, custom: [{ id: "x1abc", label: "Taille", required: true, options: ["S", "M"] }, { id: "x2abc", label: "Heure", required: false, options: [] }] });
  it("réclame les champs obligatoires et refuse une réponse hors liste", () => {
    expect(missing(form, { extra: {} })).toEqual(["email", "x1abc"]);
    expect(missing(form, { email: "a@b.cm", extra: { x1abc: "XL" } })).toEqual(["x1abc"]);
    expect(missing(form, { email: "a@b.cm", extra: { x1abc: "M" } })).toEqual([]);
  });
  it("ne garde que les champs de la boutique", () => expect(extraOf(form, { x1abc: "M", pirate: "1", x2abc: " " })).toEqual([{ label: "Taille", value: "M" }]));
});

describe("fenêtres", () => {
  const promo = { id: "p1", code: "CODE", active: true, maxUses: null, used: 0, startsAt: "2026-01-01T00:00:00Z", endsAt: "2026-02-01T00:00:00Z" } as Promo;
  const pop = (x: Partial<Popup>): Popup => ({ id: x.kind ?? "a", kind: "bienvenue", name: "", active: true, promotionId: null, page: "toutes", delay: 0, title: "", message: "", image: "", button: "", href: "/", ask: "whatsapp", askName: false, ...x });
  const during = Date.parse("2026-01-15T00:00:00Z"), after = Date.parse("2026-03-01T00:00:00Z"), none = () => false;
  it("jamais pendant un achat, jamais pour une promotion terminée, jamais deux fois", () => {
    const list = [pop({ kind: "rebours", promotionId: "p1" }), pop({ kind: "bienvenue", page: "accueil" })];
    expect(pickPopup(list, [promo], "/commande", during, none)).toBeNull();
    expect(pickPopup(list, [promo], "/avis/1", during, none)).toBeNull();
    expect(pickPopup(list, [promo], "/", during, none)?.popup.kind).toBe("rebours");
    expect(pickPopup(list, [promo], "/", after, none)?.popup.kind).toBe("bienvenue");
    expect(pickPopup(list, [promo], "/shop", after, none)).toBeNull();
    expect(pickPopup(list, [promo], "/", during, () => true)).toBeNull();
  });
  it("chaque modèle part avec un titre", () => { for (const m of Object.values(POPUPS)) expect(m.start.title).toBeTruthy(); });
});

/** Archive ZIP minimale, comme en produit Excel. */
function zip(files: Record<string, string>): Buffer {
  const parts: Buffer[] = [], dir: Buffer[] = []; let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = deflateRawSync(Buffer.from(text)), n = Buffer.from(name), head = Buffer.alloc(30), c = Buffer.alloc(46);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(8, 8); head.writeUInt32LE(data.length, 18); head.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(data.length, 20); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    parts.push(head, n, data); dir.push(c, n); at += 30 + n.length + data.length;
  }
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, ...dir, end]);
}
describe("import de produits", () => {
  it("lit les prix tels qu'on les écrit", () => { expect(["14 900", "14900 FCFA", "14900,00", "14.900", "1,250,000"].map(priceOf)).toEqual([14900, 14900, 14900, 14900, 1250000]); expect(priceOf("cher")).toBeNaN(); });
  it("CSV : points-virgules, guillemets, variantes regroupées, erreurs à la bonne ligne", () => {
    const { products, errors } = readProducts(readSheet(Buffer.from('\uFEFFNom;Référence;Variante;Prix;Prix barré\r\n"Lampe ""Pro""; LED";lam 01;Noir;14 900;19 900\r\nLampe "Pro"; LED;x\r\n"Lampe ""Pro""; LED";LAM-02;Blanc;15000;\r\n')));
    expect(products).toEqual([{ name: 'Lampe "Pro"; LED', category: "", short: "", active: false, variants: [{ sku: "LAM-01", title: "Noir", price: 14900, compareAt: 19900 }, { sku: "LAM-02", title: "Blanc", price: 15000, compareAt: null }] }]);
    expect(errors).toHaveLength(1); expect(errors[0]).toContain("Ligne 3");
    expect(readProducts([["Nom"]]).errors[0]).toContain("Référence, Prix");
  });
  it("Excel : textes partagés, cellules vides, nombres", () => {
    const x = zip({ "xl/sharedStrings.xml": "<sst><si><t>Nom</t></si><si><t>Prix</t></si><si><r><t>Th&#233; </t></r><r><t>&amp; co</t></r></si></sst>", "xl/worksheets/sheet1.xml": '<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="C2"><v>4500</v></c></row></sheetData>' });
    expect(readSheet(x)).toEqual([["Nom", "", "Prix"], ["Thé & co", "", "4500"]]);
    expect(() => readSheet(x.subarray(0, 40))).toThrow();
  });
});

describe("notifications sur le téléphone", () => {
  it("chiffre comme l'exemple de la RFC 8291", () => {
    const server = createECDH("prime256v1"); server.setPrivateKey(Buffer.from("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw", "base64url"));
    const body = encryptPush("When I grow up, I want to be a watermelon", { p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" }, Buffer.from("DGv6ra1nlYgDCS1FRnbzlw", "base64url"), server);
    expect(body.toString("base64url")).toBe("DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
  });
  it("un appareil relit ce qui lui est envoyé", () => {
    const device = createECDH("prime256v1"), pub = device.generateKeys(), auth = Buffer.alloc(16, 7);
    const b = encryptPush("Nouvelle commande", { p256dh: pub.toString("base64url"), auth: auth.toString("base64url") }), salt = b.subarray(0, 16), server = b.subarray(21, 86), data = b.subarray(86);
    const k = (s: Buffer, i: Buffer, info: Buffer | string, n: number) => Buffer.from(hkdfSync("sha256", i, s, info, n));
    const ikm = k(auth, device.computeSecret(server), Buffer.concat([Buffer.from("WebPush: info\0"), pub, server]), 32);
    const d = createDecipheriv("aes-128-gcm", k(salt, ikm, "Content-Encoding: aes128gcm\0", 16), k(salt, ikm, "Content-Encoding: nonce\0", 12)); d.setAuthTag(data.subarray(-16));
    expect(Buffer.concat([d.update(data.subarray(0, -16)), d.final()]).toString()).toBe("Nouvelle commande\x02");
  });
  it("signe avec une clé stable, et n'appelle que les services connus", () => {
    const { publicKey } = vapidKeys("secret"), raw = Buffer.from(publicKey, "base64url"), [, token] = /t=([^,]+)/.exec(vapidHeader("https://fcm.googleapis.com/x", "secret", "mailto:a@b.cm"))!, [h, c, s] = token!.split(".");
    const key = createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: raw.subarray(1, 33).toString("base64url"), y: raw.subarray(33).toString("base64url") } });
    expect(verify("sha256", Buffer.from(`${h}.${c}`), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(s!, "base64url"))).toBe(true);
    expect(vapidKeys("secret").publicKey).toBe(publicKey);
    expect(["https://fcm.googleapis.com/fcm/send/x", "https://web.push.apple.com/x"].every(pushHost)).toBe(true);
    expect(["http://fcm.googleapis.com/x", "https://localhost/x", "https://fcm.googleapis.com.pirate.cm/x", "https://a@fcm.googleapis.com/x", "x"].some(pushHost)).toBe(false);
  });
});
