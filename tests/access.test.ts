import { describe, expect, it } from "vitest";
import { type Access, allowed, can, entry } from "../src/lib/access";

const member = (areas: Access["areas"], storeIds: string[] | null = null): Access => ({ owner: false, areas, storeIds });

describe("droits de l'équipe", () => {
  it("le propriétaire a tout, un membre sans zone n'a rien", () => {
    expect(can({ owner: true, areas: [], storeIds: [] }, "console", "a")).toBe(true);
    expect(allowed(member([]), "orders.update", "a")).toBe(false);
    expect(allowed(member([]), "media.upload", "a")).toBe(false);
  });
  it("une zone ne donne que ses permissions", () => {
    expect(allowed(member(["commandes"]), "orders.update", "a")).toBe(true);
    expect(allowed(member(["commandes"]), "books.write", "a")).toBe(false);
    expect(allowed(member(["commandes"]), "console.manage")).toBe(false);
  });
  it("les boutiques non attribuées restent fermées", () => {
    expect(allowed(member(["site"], ["a"]), "content.publish", "a")).toBe(true);
    expect(allowed(member(["site"], ["a"]), "content.publish", "b")).toBe(false);
    expect(allowed(member(["site"], []), "content.publish", "a")).toBe(false);
  });
  it("ouvre une boutique sur la première zone permise", () => {
    expect(entry(member(["site"]), "a")).toBe("/editeur");
    expect(entry(member(["console"]), "a")).toBeNull();
  });
});
