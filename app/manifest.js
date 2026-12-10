export default function manifest() {
  return {
    name: "Vintage Searcher — Wine reviews & vintages",
    short_name: "Vintage Searcher",
    description:
      "Wine vintages, regions, tasting notes and reviews from around the world.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f7f2e7",
    theme_color: "#840976",
    lang: "en",
    categories: ["food", "lifestyle", "reference"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
    shortcuts: [
      {
        name: "Search wines",
        short_name: "Search",
        url: "/search",
        description: "Search the tasting-note database",
      },
      {
        name: "My cellar",
        short_name: "Cellar",
        url: "/saved",
        description: "Wines you have saved",
      },
      {
        name: "Vintage chart",
        short_name: "Vintages",
        url: "/vintages",
        description: "Vintage quality by year",
      },
    ],
  };
}
