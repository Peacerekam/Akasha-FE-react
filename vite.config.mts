import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// index.html marks the ad script with vite-ignore, because its src is a placeholder the backend fills in.
// Vite drops that attribute but leaves the space before it; the backend needs the tag without it.
const cleanAdScriptTag: Plugin = {
  name: "clean-ad-script-tag",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler: (html) => html.replace(/(<script src="\$AD_SCRIPT")\s+>/, "$1>"),
  },
};

// The backend serves the built page from _index.html, so the build writes it under that name.
const renameIndexHtml: Plugin = {
  name: "rename-index-html",
  apply: "build",
  enforce: "post",
  generateBundle(_options, bundle) {
    const html = bundle["index.html"];
    if (!html) this.error("index.html is missing from the bundle");
    html.fileName = "_index.html";
  },
};

export default defineConfig({
  plugins: [react(), cleanAdScriptTag, renameIndexHtml],
  server: {
    // backend CORS only allows localhost:3000, so fail instead of picking another port
    port: 3000,
    strictPort: true,
    open: true,
  },
  build: {
    outDir: "build",
    assetsDir: "static",
    // Styles share global class names across pages, so they stay in one stylesheet. Grouping them
    // in one chunk keeps them in import order; otherwise it depends on how the code is split.
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        manualChunks: (id) => (/\.s?css$/.test(id) ? "style" : undefined),
      },
    },
  },
});
