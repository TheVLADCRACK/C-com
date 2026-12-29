import type { MetadataRoute } from "next";

/** Application installable de l'outil : écran d'accueil du téléphone, plein écran, raccourcis. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "C-com",
    short_name: "C-com",
    description: "Gérez vos boutiques : commandes, stock, paniers abandonnés et comptabilité.",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f6f3f5",
    theme_color: "#f6f3f5",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Vue d'ensemble", url: "/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Boutiques", url: "/boutiques", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
