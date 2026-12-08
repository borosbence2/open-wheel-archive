// Renders numbered contact sheets of each new car's chosen candidate for visual review.
// Usage: node tools/review-sheets.ts            -> raw/review/sheet-01.png ... + raw/review/index.json
// Review decisions then go into research/review.json (see tools/extend-roster.ts).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp, { type OverlayOptions } from 'sharp';
import { ROSTER } from '../src/data/roster.ts';
import type { CarMatch } from './match-cars.ts';

const W = 320, H = 180, LABEL = 30, COLS = 5, ROWS = 4;
const matches: CarMatch[] = JSON.parse(readFileSync('research/car-matches.json', 'utf8'));
const catalog: any[] = JSON.parse(readFileSync('research/catalog/sketchfab.json', 'utf8'));
const review: { [t: string]: string } = existsSync('research/review.json') ? JSON.parse(readFileSync('research/review.json', 'utf8')) : {};
const curated = new Set(ROSTER.filter((r) => r.blurb).map((r) => r.wiki.toLowerCase()));
const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]!));

const items = matches
  .filter((m) => !curated.has(m.car.title.toLowerCase()) && m.car.year && review[m.car.title] !== 'reject')
  .map((m) => {
    const d = review[m.car.title]?.split('|')[0];
    const c = d ? m.candidates.find((x) => x.uid.startsWith(d)) ?? catalog.find((r) => r.uid.startsWith(d)) : m.candidates[0].score > 0 ? m.candidates[0] : undefined;
    return { m, c };
  })
  .filter((x) => x.c);

mkdirSync('raw/review', { recursive: true });
mkdirSync('raw/thumbs', { recursive: true });
const index: Array<{ n: number; title: string; uid: string }> = [];
const perSheet = COLS * ROWS;
for (let s = 0; s * perSheet < items.length; s++) {
  const tiles: OverlayOptions[] = [];
  const page = items.slice(s * perSheet, (s + 1) * perSheet);
  for (let i = 0; i < page.length; i++) {
    const { m, c } = page[i];
    const n = s * perSheet + i + 1;
    index.push({ n, title: m.car.title, uid: c.uid });
    const rec = catalog.find((r) => r.uid === c.uid);
    const file = `raw/thumbs/${c.uid}.jpg`;
    if (!existsSync(file) && rec?.thumb) {
      const res = await fetch(rec.thumb);
      if (res.ok) writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    }
    const img = existsSync(file)
      ? await sharp(file).resize(W, H, { fit: 'cover' }).toBuffer()
      : await sharp({ create: { width: W, height: H, channels: 3, background: '#400' } }).png().toBuffer();
    const x = (i % COLS) * W, y = Math.floor(i / COLS) * (H + LABEL);
    const label = `#${n} ${m.car.title} (${m.car.year})`.slice(0, 40);
    const svg = Buffer.from(`<svg width="${W}" height="${LABEL}"><rect width="100%" height="100%" fill="#111"/><text x="5" y="21" font-family="Arial" font-size="16" fill="#fff">${esc(label)}</text></svg>`);
    tiles.push({ input: img, left: x, top: y }, { input: svg, left: x, top: y + H });
  }
  const out = `raw/review/sheet-${String(s + 1).padStart(2, '0')}.png`;
  await sharp({ create: { width: COLS * W, height: ROWS * (H + LABEL), channels: 3, background: '#000' } })
    .composite(tiles).png().toFile(out);
}
writeFileSync('raw/review/index.json', JSON.stringify(index, null, 1));
console.error(`${items.length} cars on ${Math.ceil(items.length / perSheet)} sheets in raw/review/`);
