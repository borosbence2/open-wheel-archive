// Builds the master list of real F1 cars from Wikipedia: every article under
// Category:Formula One cars (two levels of subcategories) that has a racing-car infobox.
// Output: research/wiki-f1-cars.json  [{ title, name, constructor, year, code, keys }]
// Usage: node tools/wiki-cars.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { fetchInfoboxes, wikiGet } from './fetch-infobox.ts';

const API = 'https://en.wikipedia.org/w/api.php';
const SKIP_CATS = /by season|never raced|championship.winning|hybrid/i;

export interface WikiCar {
  title: string;
  name: string;
  constructor: string;
  year: number | null;
  /** Chassis designation(s), squashed: "MP4/23" -> ["mp423"], "158/159" -> ["158", "159"]. */
  codes: string[];
  /** Lowercase constructor word that must appear in a matching model's name or tags. */
  maker: string;
}

async function members(cat: string, type: 'page' | 'subcat'): Promise<string[]> {
  const out: string[] = [];
  let cont: string | undefined;
  do {
    const params = new URLSearchParams({
      action: 'query', list: 'categorymembers', cmtitle: cat, cmtype: type, cmlimit: '500',
      format: 'json', formatversion: '2', ...(cont ? { cmcontinue: cont } : {}),
    });
    const d: any = await wikiGet(`${API}?${params}`);
    await new Promise((r) => setTimeout(r, 400));
    out.push(...d.query.categorymembers.map((m: any) => m.title));
    cont = d.continue?.cmcontinue;
  } while (cont);
  return out;
}

const squash = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

/** Split "McLaren MP4/23" into maker "mclaren" and codes ["mp423"]. */
export function identity(title: string): { maker: string; codes: string[] } {
  const clean = title.replace(/\s*\(.*\)\s*$/, '');
  const words = clean.split(/\s+/).filter((w) => !/^f1$/i.test(w));
  const i = words.findIndex((w) => /\d/.test(w));
  const maker = squash((words[0] ?? '').split('-')[0]);
  if (i < 0) return { maker, codes: [] };
  const raw = words[i];
  // "158/159": alternative numbers. "MP4/4": one designation.
  const codes = /^\d+\/\d+$/.test(raw) ? raw.split('/') : [squash(raw)];
  // Two-word designations such as "BGP 001" or "RB 19".
  if (i > 0 && /^[A-Za-z]{1,4}$/.test(words[i - 1]) && /^\d+$/.test(raw) && i - 1 > 0) codes.push(squash(words[i - 1] + raw));
  return { maker, codes: codes.filter(Boolean) };
}

async function main(): Promise<void> {
  const root = 'Category:Formula One cars';
  const cats = [root];
  for (const sub of await members(root, 'subcat')) {
    if (SKIP_CATS.test(sub)) continue;
    cats.push(sub);
    for (const sub2 of await members(sub, 'subcat')) if (!SKIP_CATS.test(sub2)) cats.push(sub2);
  }
  const titles = new Set<string>();
  for (const c of cats) for (const t of await members(c, 'page')) if (t !== 'Formula One car') titles.add(t);
  console.error(`${cats.length} categories, ${titles.size} articles; fetching infoboxes…`);

  const boxes = await fetchInfoboxes([...titles]);
  const cars: WikiCar[] = [];
  const seen = new Set<string>(); // several category entries can redirect to one article
  for (const [title, box] of boxes) {
    if (!box || seen.has(box.title)) continue;
    seen.add(box.title);
    // Own-property lookup: `fields.constructor` would otherwise be Object.prototype.constructor.
    const f = (k: string): string | undefined => (Object.hasOwn(box.fields, k) ? box.fields[k] : undefined);
    const yearText = `${f('debut') ?? ''} ${f('production') ?? ''} ${title}`;
    const y = /\b(19[5-9]\d|20[0-2]\d)\b/.exec(yearText);
    cars.push({
      title: box.title,
      name: (f('name') ?? box.title).split('\n')[0],
      constructor: (f('constructor') ?? '').split('\n')[0],
      year: y ? Number(y[1]) : null,
      ...identity(box.title),
    });
  }
  cars.sort((a, b) => (a.year ?? 0) - (b.year ?? 0) || a.title.localeCompare(b.title));
  mkdirSync('research', { recursive: true });
  writeFileSync('research/wiki-f1-cars.json', JSON.stringify(cars, null, 1));
  console.error(`wrote ${cars.length} cars with an infobox`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
