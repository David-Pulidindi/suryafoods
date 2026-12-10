import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Surya 3 Star Tea",
    short_name: "Surya Tea",
    description: "Premium and authentic tea from East Godavari. Order Surya 3 Star and One Horse teas online.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f3f6f2",
    theme_color: "#17564e",
    lang: "en-IN",
    categories: ["food", "shopping"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
