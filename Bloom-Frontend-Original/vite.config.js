import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const frontendRoot = path.dirname(fileURLToPath(import.meta.url));

function findHtmlPages(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      if (["Backend", "dist", "node_modules"].includes(entry.name)) return [];
      return findHtmlPages(fullPath);
    }
    return entry.isFile() && entry.name.endsWith(".html") ? [fullPath] : [];
  });
}

const pages = Object.fromEntries(
  findHtmlPages(frontendRoot).map((file) => {
    const outputName = path.relative(frontendRoot, file).split(path.sep).join("/").replace(/\.html$/, "");
    return [outputName, file];
  })
);

export default defineConfig({
  root: frontendRoot,
  base: "/",
  build: {
    outDir: path.join(frontendRoot, "dist"),
    emptyOutDir: true,
    rolldownOptions: { input: pages }
  }
});