// Joins every roster car to F1DB (CC BY 4.0, github.com/f1db/f1db) and writes src/data/f1db.json:
// seasons, entrants, drivers and titles per car.
// Usage: node tools/f1db.ts [path/to/f1db.json]   (default raw/f1db/f1db.json, from the
// f1db-json-single release asset)
//
// F1DB records chassis per season entry, not per race result, so when an entry ran several chassis
// in one season, its drivers and titles are attributed to all of them; those seasons are marked
// `shared` and the UI says so.
import { readFileSync, writeFileSync } from 'node:fs';
import { ROSTER } from '../src/data/roster.ts';
import { identity } from './wiki-cars.ts';

export interface F1dbCar {
  chassis: string[];
  seasons: number[];
  shared: number[];
  entrants: string[];
  drivers: Array<{ name: string; seasons: number[] }>;
  constructorsTitles: number[];
  driversTitles: Array<{ year: number; name: string }>;
}

const src = process.argv[2] ?? 'raw/f1db/f1db.json';
const db: any = JSON.parse(readFileSync(src, 'utf8'));
const squash = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const tokens = (s: string) => {
  const t = s.split(/[\s/_,()-]+/).map(squash).filter(Boolean);
  const out = new Set(t);
  out.add(squash(s));
  for (let i = 0; i + 1 < t.length; i++) out.add(t[i] + t[i + 1]);
  return out;
};
/** Exact code or code + one variant letter (49 -> 49B, FW14 -> FW14B). */
const codeHit = (tok: Set<string>, code: string) =>
  tok.has(code) || [...tok].some((t) => t.length === code.length + 1 && t.startsWith(code) && /[a-z]$/.test(t));

const driverName = new Map<string, string>(db.drivers.map((d: any) => [d.id, d.name]));
const entrantName = new Map<string, string>(db.entrants.map((e: any) => [e.id, e.name]));
const chassisIndex = (db.chassis as any[]).map((c) => ({ ...c, tok: tokens(`${c.name} ${c.fullName}`), cons: squash(c.constructorId) }));

const out: { [carId: string]: F1dbCar } = {};
let unmatched: string[] = [];
for (const car of ROSTER) {
  const { maker, codes: baseCodes } = identity(car.wiki);
  // Also try everything after the maker, squashed: "Ferrari 412 T1" -> "412t1".
  const rest = squash(car.wiki.replace(/\s*\(.*\)\s*$/, '').split(/\s+/).slice(1).filter((w) => !/^f1$/i.test(w)).join(''));
  const codes = rest && /\d/.test(rest) ? [...baseCodes, rest] : baseCodes;
  if (!maker || !codes.length) { unmatched.push(car.id); continue; }
  const hits = chassisIndex.filter((c) => (c.cons.startsWith(maker) || maker.startsWith(c.cons.slice(0, 4)))
    && codes.some((code) => codeHit(c.tok, code)));
  if (!hits.length) { unmatched.push(car.id); continue; }
  const ids = new Set(hits.map((c) => c.id));
  const rec: F1dbCar = { chassis: [...ids], seasons: [], shared: [], entrants: [], drivers: [], constructorsTitles: [], driversTitles: [] };
  const drivers = new Map<string, Set<number>>();
  const entrants = new Set<string>();
  for (const season of db.seasons) {
    let used = false, shared = false;
    const consUsed = new Set<string>();
    const seasonDrivers = new Set<string>();
    for (const e of season.entrants ?? []) {
      for (const c of e.constructors ?? []) {
        const list: string[] = (c.chassis ?? []).map((x: any) => x.chassisId);
        if (!list.some((id) => ids.has(id))) continue;
        used = true;
        if (list.some((id) => !ids.has(id))) shared = true;
        consUsed.add(c.constructorId);
        entrants.add(entrantName.get(e.entrantId) ?? e.entrantId);
        for (const d of c.drivers ?? []) {
          if (d.testDriver) continue;
          seasonDrivers.add(d.driverId);
          if (!drivers.has(d.driverId)) drivers.set(d.driverId, new Set());
          drivers.get(d.driverId)!.add(season.year);
        }
      }
    }
    if (!used) continue;
    rec.seasons.push(season.year);
    if (shared) rec.shared.push(season.year);
    for (const s of season.constructorStandings ?? []) {
      if (s.championshipWon && consUsed.has(s.constructorId)) rec.constructorsTitles.push(season.year);
    }
    for (const s of season.driverStandings ?? []) {
      if (s.championshipWon && seasonDrivers.has(s.driverId)) rec.driversTitles.push({ year: season.year, name: driverName.get(s.driverId) ?? s.driverId });
    }
  }
  if (!rec.seasons.length) { unmatched.push(car.id); continue; }
  rec.entrants = [...entrants].slice(0, 12);
  rec.drivers = [...drivers].map(([id, ys]) => ({ name: driverName.get(id) ?? id, seasons: [...ys].sort() }))
    .sort((a, b) => a.seasons[0] - b.seasons[0] || b.seasons.length - a.seasons.length);
  out[car.id] = rec;
}
writeFileSync('src/data/f1db.json', JSON.stringify(out));
console.error(`f1db: ${Object.keys(out).length}/${ROSTER.length} cars joined; unmatched: ${unmatched.join(', ')}`);
