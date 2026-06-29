// @ts-check
import vercel from "@astrojs/vercel";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://psb.vn",
  output: "server",
  adapter: vercel(),
});
