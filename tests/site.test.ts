import { describe, expect, it, vi } from "vitest";

vi.stubEnv("ROOT_DOMAIN", "c-com.nerix.site");
const { storeKey, storeUrl } = await import("@/lib/site");
const store = (domain = "") => ({ slug: "maboutique", settings: { domain } });

describe("adresse des boutiques", () => {
  it("donne une adresse qui marche sans DNS, ou le domaine relié", () => {
    expect(storeUrl(store(), "/shop")).toBe("https://c-com.nerix.site/s/maboutique/shop");
    expect(storeUrl(store("maboutique.com"), "/shop")).toBe("https://maboutique.com/shop");
  });
  it("réserve l'hôte de l'outil, les adresses techniques et les hôtes truqués", () => {
    for (const h of ["c-com.nerix.site", "C-COM.nerix.site", "www.c-com.nerix.site", "api.c-com.nerix.site", "a.b.c-com.nerix.site", "127.0.0.1:3000", "localhost:3000", "[::1]", "x/../y.com", "", null]) expect(storeKey(h)).toBe("");
  });
  it("reconnaît un sous-domaine ou un domaine, avec ou sans www", () => {
    expect(storeKey("maboutique.c-com.nerix.site")).toBe("maboutique");
    expect(storeKey("www.MaBoutique.com:443")).toBe("maboutique.com");
    expect(storeKey("maboutique.nerix.site")).toBe("maboutique.nerix.site");
  });
});
