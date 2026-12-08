// Matches catalogue models (research/catalog/sketchfab.json) to real cars
// (research/wiki-f1-cars.json) and ranks the candidates for each car.
// Output: research/car-matches.json. Usage: node tools/match-cars.ts
import { readFileSync, writeFileSync } from 'node:fs';
import type { WikiCar } from './wiki-cars.ts';

interface Rec {
  uid: string; name: string; user: string; license: string | null; downloadable: boolean;
  faces: number; glbBytes: number | null; textures: number | null; likes: number;
  tags: string[]; flags: string[]; kind: string; thumb: string | null; year: number | null;
}

export interface Candidate {
  uid: string; name: string; user: string; license: string | null; downloadable: boolean;
  faces: number; glbBytes: number | null; likes: number; flags: string[]; score: number;
}
export interface CarMatch { car: WikiCar; candidates: Candidate[] }

const squash = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const JUNK = /low[\s-]?poly|minecraft|lego|\btoy\b|cartoon|chibi|choro|3d[\s-]?print|printable|\bstl\b|keychain|papercraft|voxel|pixel|roblox|\bps1\b|blocky|kart/i;

/** Squashed name tokens plus adjacent pairs ("MP4 4" -> "mp44", "RB 19" -> "rb19"). */
function tokens(name: string): Set<string> {
  // Percentages ("Remesh, 25%") are never chassis numbers.
  const t = name.split(/[\s|_,()[\]]+/).filter((w) => !w.endsWith('%')).map(squash).filter(Boolean);
  const out = new Set(t);
  for (let i = 0; i + 1 < t.length; i++) out.add(t[i] + t[i + 1]);
  return out;
}

/** Exact code, or the code plus one variant letter ("72d", "49b", "fw14b"). */
function hasCode(tok: Set<string>, code: string): boolean {
  if (tok.has(code)) return true;
  for (const t of tok) if (t.length === code.length + 1 && t.startsWith(code) && /[a-z]$/.test(t)) return true;
  return false;
}

function score(r: Rec): number {
  const text = `${r.name} ${r.tags.join(' ')}`;
  let s = 0;
  if (r.downloadable) s += 4;
  if (!r.downloadable || (r.textures ?? 0) > 0) s += 2;
  s += Math.min(r.likes, 200) / 40;
  if (JUNK.test(text)) s -= 6;
  if (r.faces < 15_000) s -= 3;
  if (r.faces > 3_000_000) s -= 2;
  if (r.faces >= 80_000 && r.faces <= 1_500_000) s += 1;
  if (r.flags.includes('rip-keyword')) s -= 1;
  if (r.flags.includes('ai-generated')) s -= 2;
  return Math.round(s * 10) / 10;
}

function main(): void {
  const cars: WikiCar[] = JSON.parse(readFileSync('research/wiki-f1-cars.json', 'utf8'));
  const recs: Rec[] = JSON.parse(readFileSync('research/catalog/sketchfab.json', 'utf8'));
  const byCode = new Map<string, WikiCar[]>();
  for (const c of cars) for (const code of c.codes) if (code.length >= 2) byCode.set(code, [...(byCode.get(code) ?? []), c]);

  const matches = new Map<string, CarMatch>();
  for (const r of recs) {
    if (r.kind === 'part') continue;
    const tok = tokens(r.name);
    const hay = squash(`${r.name} ${r.tags.join(' ')}`);
    const yearInName = /\b(19[5-9]\d|20[0-2]\d)\b/.exec(r.name);
    let best: { car: WikiCar; exact: boolean; dy: number } | null = null;
    for (const [code, list] of byCode) {
      if (!hasCode(tok, code)) continue;
      for (const car of list) {
        if (!car.maker || !hay.includes(car.maker)) continue;
        const dy = yearInName && car.year ? Math.abs(Number(yearInName[1]) - car.year) : 0;
        if (dy > 3) continue;
        const exact = tok.has(code);
        if (!best || (exact && !best.exact) || (exact === best.exact && dy < best.dy)) best = { car, exact, dy };
      }
    }
    if (!best) continue;
    const m = matches.get(best.car.title) ?? { car: best.car, candidates: [] };
    m.candidates.push({
      uid: r.uid, name: r.name, user: r.user, license: r.license, downloadable: r.downloadable,
      faces: r.faces, glbBytes: r.glbBytes, likes: r.likes, flags: r.flags, score: score(r),
    });
    matches.set(best.car.title, m);
  }
  const out = [...matches.values()]
    .map((m) => ({ ...m, candidates: m.candidates.sort((a, b) => b.score - a.score).slice(0, 4) }))
    .sort((a, b) => (a.car.year ?? 0) - (b.car.year ?? 0));
  writeFileSync('research/car-matches.json', JSON.stringify(out, null, 1));
  const usable = out.filter((m) => m.candidates[0].score > 0);
  console.error(`${out.length} cars matched; ${usable.length} with a top candidate scoring > 0; ` +
    `${usable.filter((m) => m.candidates[0].downloadable).length} of those downloadable`);
}

main();
