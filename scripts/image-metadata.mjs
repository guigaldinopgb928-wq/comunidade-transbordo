import { readdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const root = new URL("../public/transbordo/", import.meta.url);
const sizes = {};
for (const file of (await readdir(root)).sort()) {
  if (!/\.(jpe?g|png|webp)$/i.test(file)) continue;
  const { width, height } = await sharp(new URL(file, root).pathname.replace(/^\/(?=[A-Za-z]:)/, "")).metadata();
  sizes[`/transbordo/${file}`] = { width, height };
}
await writeFile(new URL("../app/image-dimensions.json", import.meta.url), JSON.stringify(sizes, null, 2) + "\n");
