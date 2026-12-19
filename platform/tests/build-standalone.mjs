import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (path) => readFile(resolve(root, path), "utf8");
let html = await read("index.html");
for (const path of ["css/themes.css", "css/styles.css", "css/responsive.css"]) {
  html = html.replace(`<link rel="stylesheet" href="${path}">`, `<style>\n${await read(path)}\n</style>`);
}
html = html.replace('<script src="js/theme-init.js"></script>', `<script>\n${await read("js/theme-init.js")}\n</script>`);
const modules = [];
for (const path of ["js/theme.js", "js/clipboard.js", "js/app.js"]) {
  modules.push((await read(path)).replace(/^import .*;\s*$/gm, "").replace(/^export /gm, ""));
}
html = html.replace('<script type="module" src="js/app.js"></script>', "");
html = html.replace("</body>", `<script>\n(() => {\n"use strict";\n${modules.join("\n")}\n})();\n</script>\n</body>`);
const destination = process.argv[2];
if (!destination) throw new Error("Provide an output HTML path.");
await writeFile(resolve(destination), html);
console.log("Standalone HTML created.");
