import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destination = path.join(root, 'outputs/vercel-site');
const site = process.env.NEXT_PUBLIC_SITE_URL || 'https://comunidadetransbordo.com.br';
const parsed = new URL(site);
if (parsed.protocol !== 'https:' || parsed.pathname !== '/' || parsed.search || parsed.hash) throw new Error('Expected an HTTPS origin');
const oldOrigin = 'https://comunidade-transbordo.vercel.app';

await mkdir(destination, { recursive: true });
await cp(path.join(root, 'deploy/vercel'), destination, { recursive: true });
await cp(path.join(root, 'public'), path.join(destination, 'public'), { recursive: true });
await cp(path.join(root, 'postcss.config.mjs'), path.join(destination, 'postcss.config.mjs'));
for (const name of ['layout.tsx', 'globals.css', 'editor-config.ts', 'editor-publication.ts', 'image-tools.ts', 'image-dimensions.json', 'editor/page.tsx', 'editor/layout.tsx']) {
  const filename = path.join(destination, 'app', name);
  await mkdir(path.dirname(filename), { recursive: true });
  const source = await readFile(path.join(root, 'app', name), 'utf8');
  await writeFile(filename, source.replaceAll(oldOrigin, parsed.origin).replace('from "../page"', 'from "../site-home"'));
}
await writeFile(path.join(destination, 'app/site-home.tsx'), (await readFile(path.join(root, 'app/page.tsx'), 'utf8')).replaceAll(oldOrigin, parsed.origin));
for (const name of ['robots.txt', 'sitemap.xml']) {
  const filename = path.join(destination, 'public', name);
  await writeFile(filename, (await readFile(filename, 'utf8')).replaceAll(oldOrigin, parsed.origin));
}
console.log(`Vercel source prepared at ${destination}`);
console.log(`Canonical origin: ${parsed.origin}`);
