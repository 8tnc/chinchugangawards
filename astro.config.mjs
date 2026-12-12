// @ts-check
import { defineConfig } from "astro/config";

// @ts-ignore
import tailwind from "@astrojs/tailwind";

// @ts-ignore
import react from "@astrojs/react";

// https://astro.build/config
export default defineConfig({
  // Publicado en GitHub Pages: https://8tnc.github.io/chinchugangawards/
  site: "https://8tnc.github.io",
  base: "/chinchugangawards",
  integrations: [tailwind(), react()],
  output: "static",
  i18n: {
    defaultLocale: "es",
    locales: ["es", "en"],
    routing: {
      prefixDefaultLocale: false,
    },
  },
});
