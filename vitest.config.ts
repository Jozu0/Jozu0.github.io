/// <reference types="vitest/config" />
import { getViteConfig } from "astro/config";

// Reuses the Astro/Vite configuration so tests resolve modules like the site does.
export default getViteConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
