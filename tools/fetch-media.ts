// Photos for every roster car from Wikimedia Commons, with the credit each licence asks for.
// Sources, in order: the Wikipedia article's lead image, the Wikidata item's image (P18), then
// files in the car's Commons category (Wikidata P373). Only freely licensed Commons files are kept:
// en.wikipedia's local non-free (fair-use) images never pass, because they are not on Commons.
//
// Wikimedia rate-limits anonymous clients per IP, so this is slow on purpose (1.5 s between
// requests) and resumable: progress is cached in raw/media-cache.json.
// Output: src/data/media.json. Usage: node tools/fetch-media.ts
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { ROSTER } from '../src/data/roster.ts';
import { wikiGet } from './fetch-infobox.ts';
import type { CarMedia, Photo } from '../src/data/types.ts';

const WP = 'https://en.wikipedia.org/w/api.php';
const WD = 'https://www.wikidata.org/w/api.php';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const CACHE = 'raw/media-cache.json';
const MAX_PHOTOS = 6;
const GAP_MS = 1500;
const FREE = /^(cc|public domain|pd|attribution|copyrighted free use|gfdl|fal|free art|no restrictions|cc0)/i;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const q = (base: string, params: Record<string, string>) =>
  `${base}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`;

interface Cache {
  page: { [wiki: string]: { qid?: string; lead?: string } };
  wd: { [qid: string]: { category?: string; image?: string } };
  /** Free photos found in each car's Commons category (already filtered), by car id. */
  category: { [carId: string]: Photo[] };
  /** Licence info for lead / P18 files; null = not on Commons or not free. */
  files: { [file: string]: Photo | null };
}

const cache: Cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : { page: {}, wd: {}, category: {}, files: {} };
const save = () => { mkdirSync('raw', { recursive: true }); writeFileSync(CACHE, JSON.stringify(cache)); };
const get = async (url: string) => { const d = await wikiGet(url); await sleep(GAP_MS); return d; };

/** Strip HTML from Commons metadata to plain text. */
function plain(html: string | undefined, max: number): string {
  const t = (html ?? '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** imageinfo page -> Photo, or null when missing or not freely licensed. */
function toPhoto(p: any): Photo | null {
  const ii = p?.imageinfo?.[0];
  const m = ii?.extmetadata;
  if (!ii || !m) return null;
  const licence = plain(m.LicenseShortName?.value, 60);
  if (m.NonFree?.value || !FREE.test(licence)) return null;
  if (!/\.(jpe?g|png|webp)$/i.test(String(p.title))) return null;
  return {
    file: String(p.title).replace(/^File:/, ''),
    page: ii.descriptionurl,
    src: ii.thumburl ?? ii.url,
    width: ii.thumbwidth ?? ii.width,
    height: ii.thumbheight ?? ii.height,
    author: plain(m.Artist?.value, 90) || 'Unknown author',
    licence,
    licenceUrl: m.LicenseUrl?.value || undefined,
    caption: plain(m.ImageDescription?.value, 180) || undefined,
  };
}

const norm = (f: string) => f.replace(/^File:/, '').replace(/_/g, ' ').trim();

async function main(): Promise<void> {
  // 1. Wikipedia: Wikidata id and lead image per article (20 per request).
  const titles = ROSTER.map((r) => r.wiki).filter((t) => !(t in cache.page));
  for (let i = 0; i < titles.length; i += 20) {
    const batch = titles.slice(i, i + 20);
    const d = await get(q(WP, { action: 'query', titles: batch.join('|'), prop: 'pageprops|pageimages', ppprop: 'wikibase_item', piprop: 'name', redirects: '1' }));
    const alias = new Map<string, string>();
    for (const n of d.query?.normalized ?? []) alias.set(n.from, n.to);
    for (const r of d.query?.redirects ?? []) alias.set(r.from, r.to);
    const byTitle = new Map<string, any>((d.query?.pages ?? []).map((p: any) => [p.title, p]));
    for (const t of batch) {
      let x = t; for (let k = 0; k < 4 && alias.has(x); k++) x = alias.get(x)!;
      const p = byTitle.get(x);
      cache.page[t] = { qid: p?.pageprops?.wikibase_item, lead: p?.pageimage };
    }
    save();
  }
  console.error(`pages: ${Object.keys(cache.page).length}`);

  // 2. Wikidata: Commons category (P373) and image (P18), 50 per request.
  const qids = [...new Set(Object.values(cache.page).map((p) => p.qid).filter((x): x is string => !!x && !(x in cache.wd)))];
  for (let i = 0; i < qids.length; i += 50) {
    const d = await get(q(WD, { action: 'wbgetentities', ids: qids.slice(i, i + 50).join('|'), props: 'claims' }));
    for (const [id, e] of Object.entries<any>(d.entities ?? {})) {
      const val = (p: string) => e.claims?.[p]?.[0]?.mainsnak?.datavalue?.value as string | undefined;
      cache.wd[id] = { category: val('P373'), image: val('P18') };
    }
    save();
  }
  console.error(`wikidata: ${Object.keys(cache.wd).length}`);

  // 3. Lead and P18 files: licence info, 50 per request.
  const singles = new Set<string>();
  for (const car of ROSTER) {
    const p = cache.page[car.wiki] ?? {};
    if (p.lead) singles.add(norm(p.lead));
    const img = p.qid ? cache.wd[p.qid]?.image : undefined;
    if (img) singles.add(norm(img));
  }
  const todo = [...singles].filter((f) => !(f in cache.files));
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50);
    const d = await get(q(COMMONS, { action: 'query', titles: batch.map((f) => `File:${f}`).join('|'), prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '960' }));
    const byTitle = new Map<string, any>((d.query?.pages ?? []).map((p: any) => [norm(p.title), p]));
    for (const f of batch) cache.files[f] = toPhoto(byTitle.get(f));
    save();
  }
  console.error(`lead/P18 files: ${Object.keys(cache.files).length}`);

  // 4. Category photos: one combined request per car (generator + imageinfo).
  let n = 0;
  for (const car of ROSTER) {
    if (car.id in cache.category) continue;
    const p = cache.page[car.wiki] ?? {};
    const cat = p.qid ? cache.wd[p.qid]?.category : undefined;
    if (!cat) { cache.category[car.id] = []; continue; }
    const d = await get(q(COMMONS, { action: 'query', generator: 'categorymembers', gcmtitle: `Category:${cat}`, gcmtype: 'file', gcmlimit: '12', prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '960' }));
    cache.category[car.id] = ((d.query?.pages ?? []) as any[]).map(toPhoto).filter((x): x is Photo => !!x);
    if (++n % 20 === 0) { save(); console.error(`categories: ${Object.keys(cache.category).length}/${ROSTER.length}`); }
  }
  save();

  // 5. Up to MAX_PHOTOS per car: lead image first, then P18, then the category.
  const out: { [carId: string]: CarMedia } = {};
  let photos = 0;
  for (const car of ROSTER) {
    const p = cache.page[car.wiki] ?? {};
    const w = p.qid ? cache.wd[p.qid] : undefined;
    const list: Photo[] = [];
    const seen = new Set<string>();
    const add = (ph: Photo | null | undefined) => { if (ph && !seen.has(ph.file) && list.length < MAX_PHOTOS) { seen.add(ph.file); list.push(ph); } };
    if (p.lead) add(cache.files[norm(p.lead)]);
    if (w?.image) add(cache.files[norm(w.image)]);
    for (const ph of cache.category[car.id] ?? []) add(ph);
    if (!list.length && !p.qid) continue;
    out[car.id] = { qid: p.qid, commonsCategory: w?.category, photos: list };
    photos += list.length;
  }
  writeFileSync('src/data/media.json', JSON.stringify(out));
  const withPhotos = Object.values(out).filter((m) => m.photos.length).length;
  console.error(`media: ${photos} photos for ${withPhotos}/${ROSTER.length} cars`);
}

await main();
