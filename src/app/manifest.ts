import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sankofa — IFT Lomé",
    short_name: "Sankofa IFT",
    description:
      "Portail des communautés tech, agenda, conventions et mémoire d'impact de l'Institut français du Togo à Lomé.",
    start_url: "/",
    display: "standalone",
    background_color: "#0B1F4B",
    theme_color: "#2F6BFF",
    lang: "fr",
    icons: [
      {
        src: "/icons/icon-192.svg",
        sizes: "192x192",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
