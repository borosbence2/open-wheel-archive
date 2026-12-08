// Adds reviewed cars to the roster: reads research/car-matches.json and the review decisions in
// research/review.json, then writes src/data/roster-extra.json and merges picks into
// src/data/picks.json. Cars already in the curated roster are skipped.
// Usage: node tools/extend-roster.ts   (then: node tools/fetch-infobox.ts && node tools/apply-picks.ts)
//
// research/review.json: { "<wiki title>": "<model uid prefix>[|embed]" | "reject" }. "|embed" shows
// the model as a Sketchfab embed even when downloadable (e.g. a scene with two cars). Cars missing
// from the file take their top candidate when it scores above 0.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { ROSTER } from '../src/data/roster.ts';
import type { CarMatch } from './match-cars.ts';

interface ExtraEntry { id: string; name: string; year: number; constructor: string; wiki: string }

const matches: CarMatch[] = JSON.parse(readFileSync('research/car-matches.json', 'utf8'));
const review: { [title: string]: string } = existsSync('research/review.json')
  ? JSON.parse(readFileSync('research/review.json', 'utf8'))
  : {};
const picks: { [id: string]: unknown } = JSON.parse(readFileSync('src/data/picks.json', 'utf8'));
const catalog: any[] = JSON.parse(readFileSync('research/catalog/sketchfab.json', 'utf8'));
const catalogPick = (prefix: string) => catalog.find((r) => r.uid.startsWith(prefix));

const curatedWiki = new Set(ROSTER.filter((r) => r.blurb).map((r) => r.wiki.toLowerCase()));
const curatedIds = new Set(ROSTER.filter((r) => r.blurb).map((r) => r.id));
const slug = (s: string) => s.replace(/\s*\(.*\)\s*$/, '').toLowerCase().normalize('NFD')
  .replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Drop previously generated picks so a re-run reflects the current review.
for (const id of Object.keys(picks)) if (!id.startsWith('_') && !curatedIds.has(id)) delete picks[id];

const extra: ExtraEntry[] = [];
const seenIds = new Set(curatedIds);
let rejected = 0;
for (const m of matches) {
  if (curatedWiki.has(m.car.title.toLowerCase()) || !m.car.year) continue;
  const [decision, mode] = (review[m.car.title] ?? '').split('|');
  if (decision === 'reject') { rejected++; continue; }
  // A reviewed uid may have dropped out of the top candidates: fall back to the catalogue record.
  const c = decision
    ? m.candidates.find((x) => x.uid.startsWith(decision)) ?? catalogPick(decision)
    : m.candidates[0].score > 0 ? m.candidates[0] : undefined;
  if (!c) { console.error(`no candidate for ${m.car.title} (${decision ?? 'top'})`); continue; }
  let id = slug(m.car.title);
  if (seenIds.has(id)) id = `${id}-${m.car.year}`;
  seenIds.add(id);
  const name = m.car.title.replace(/\s*\(.*\)\s*$/, '');
  const maker = m.car.constructor.split(/[,\n]/)[0].trim() || name.split(' ')[0];
  extra.push({ id, name, year: m.car.year, constructor: maker, wiki: m.car.title });
  picks[id] = { uid: c.uid.slice(0, 12), kind: c.downloadable && mode !== 'embed' ? 'glb' : 'sketchfab' };
}
extra.sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));
writeFileSync('src/data/roster-extra.json', JSON.stringify(extra, null, 1));
// One line per car keeps picks.json reviewable by hand.
const lines = Object.entries(picks).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v).replace(/,"/g, ', "').replace(/":/g, '": ')}`);
writeFileSync('src/data/picks.json', `{\n${lines.join(',\n')}\n}\n`);
console.error(`roster-extra: ${extra.length} cars (${extra.filter((e) => (picks[e.id] as { kind: string }).kind === 'glb').length} downloadable), ${rejected} rejected in review`);
