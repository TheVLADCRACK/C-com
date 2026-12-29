import type { NextConfig } from "next";

const security = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // SAMEORIGIN : l'éditeur affiche la boutique dans un iframe du même site ; aucun autre site ne peut l'encadrer.
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

const config: NextConfig = {
  poweredByHeader: false,
  // Hôte de l'outil, connu aussi du navigateur (src/lib/site.ts) : celui d'APP_URL, sauf si ROOT_DOMAIN est donné.
  env: { ROOT_DOMAIN: process.env.ROOT_DOMAIN || (process.env.APP_URL ? new URL(process.env.APP_URL).host : "localhost:3000") },
  // Bibliothèque de sections lue sur le disque au rendu : à embarquer dans la fonction.
  outputFileTracingIncludes: { "/**": ["./src/tabula/library.json"] },
  // Images envoyées depuis l'admin (10 Mo maximum, vérifiées côté serveur).
  // Une page déjà vue se rouvre sans attendre pendant 30 s ; une action ou une nouvelle alerte la rafraîchit aussitôt.
  experimental: { serverActions: { bodySizeLimit: "11mb" }, staleTimes: { dynamic: 30 } },
  async headers() {
    return [
      { source: "/:path*", headers: security },
      { source: "/tabula/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000" }] },
    ];
  },
};

export default config;
