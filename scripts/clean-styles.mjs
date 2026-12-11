import { readFile, writeFile } from "node:fs/promises";
import postcss from "postcss";

const file = new URL("../app/globals.css", import.meta.url);
const root = postcss.parse(await readFile(file, "utf8"));
let stableFonts = 0;
let duplicateRules = 0;
root.walkDecls((declaration) => {
  if (declaration.prop === "letter-spacing") declaration.value = "0";
  if (declaration.prop !== "font-size") return;
  const match = /^clamp\(([^,]+),\s*[\d.]+v[wh],\s*[^)]+\)$/.exec(declaration.value);
  if (match) { declaration.value = match[1]; stableFonts++; }
});
const previous = new Map();
root.walkRules((rule) => {
  const parents = [];
  for (let parent = rule.parent; parent && parent.type !== "root"; parent = parent.parent) {
    if (parent.type === "atrule") parents.unshift([parent.name, parent.params]);
  }
  if (parents.some(([name]) => name.includes("keyframes"))) return;
  const key = JSON.stringify([parents, rule.selector, rule.nodes.map((node) => node.type === "decl" ? [node.prop, node.value, Boolean(node.important)] : node.toString())]);
  if (previous.has(key)) { previous.get(key).remove(); duplicateRules++; }
  previous.set(key, rule);
});
await writeFile(file, root.toString());
console.log(JSON.stringify({ stableFonts, duplicateRules }));
