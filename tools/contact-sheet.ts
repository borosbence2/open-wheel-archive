// Builds a labelled contact sheet of catalogue thumbnails for visual curation.
// Usage: node tools/contact-sheet.ts <out.png> <uid-prefix>...
// Thumbnails are cached in raw/thumbs/ (gitignored).
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import sharp, { type OverlayOptions } from 'sharp';

const [out, ...prefixes] = process.argv.slice(2);
const catalog: any[] = JSON.parse(readFileSync('research/catalog/sketchfab.json', 'utf8'));
const W = 400, H = 225, LABEL = 34, COLS = 4;
mkdirSync('raw/thumbs', { recursive: true });

const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]!));
const tiles: OverlayOptions[] = [];
let i = 0;
for (const p of prefixes) {
  const r = catalog.find((m) => m.uid.startsWith(p));
  if (!r?.thumb) { console.error(`no thumb for ${p}`); continue; }
  const file = `raw/thumbs/${r.uid}.jpg`;
  if (!existsSync(file)) {
    const res = await fetch(r.thumb);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  const img = await sharp(file).resize(W, H, { fit: 'cover' }).toBuffer();
  const x = (i % COLS) * W, y = Math.floor(i / COLS) * (H + LABEL);
  const label = `${p} ${r.downloadable ? 'DL' : 'view'} ${r.faces.toLocaleString('en')}f — ${r.name}`.slice(0, 58);
  const svg = Buffer.from(`<svg width="${W}" height="${LABEL}"><rect width="100%" height="100%" fill="#111"/><text x="6" y="23" font-family="Arial" font-size="17" fill="#fff">${esc(label)}</text></svg>`);
  tiles.push({ input: img, left: x, top: y }, { input: svg, left: x, top: y + H });
  i++;
}
const rows = Math.ceil(i / COLS);
await sharp({ create: { width: COLS * W, height: rows * (H + LABEL), channels: 3, background: '#000' } })
  .composite(tiles).png().toFile(out);
console.error(`wrote ${out} (${i} tiles)`);
