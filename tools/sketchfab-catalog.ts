// Scrapes Sketchfab's public search API (no auth) for F1 car models and writes a catalogue with
// provenance flags. Usage: node tools/sketchfab-catalog.ts
// Output: research/catalog/sketchfab.json (every hit) and research/CATALOG.md (summary).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { ROSTER } from '../src/data/roster.ts';

const API = 'https://api.sketchfab.com/v3/search';
const UA = 'f1-viewer-catalog/0.1';
const DELAY_MS = 900; // stay well under any reasonable rate limit

interface Hit {
  uid: string;
  name: string;
  user: string;
  userDisplay: string;
  license: string | null;
  downloadable: boolean;
  faces: number;
  glbBytes: number | null;
  textures: number | null;
  likes: number;
  views: number;
  published: string;
  tags: string[];
  categories: string[];
  description: string;
  viewerUrl: string;
  embedUrl: string;
  thumb: string | null;
  queries: string[];
}

interface CatalogRecord extends Hit {
  f1Score: number;
  kind: 'car' | 'part' | 'other';
  year: number | null;
  rosterId: string | null;
  flags: string[];
}

// General sweeps get more pages than car-specific queries.
const GENERAL: string[] = [
  'formula 1', 'formula one', 'f1 car', 'f1', 'formula 1 car', 'grand prix car', 'f1 racing car',
  'open wheel race car', 'monoposto', 'vintage grand prix car', 'classic f1', 'historic racing car',
];
const DECADES = ['1950s', '1960s', '1970s', '1980s', '1990s', '2000s', '2010s', '2020s'].map((d) => `${d} f1`);
const TEAMS = [
  'ferrari f1', 'mclaren f1 car', 'williams f1', 'lotus f1', 'red bull f1', 'mercedes f1', 'brabham', 'tyrrell',
  'renault f1', 'benetton', 'jordan f1', 'sauber f1', 'toro rosso', 'alpine f1', 'aston martin f1', 'haas f1',
  'alfa romeo f1', 'minardi', 'march f1', 'ligier', 'matra f1', 'brm f1', 'vanwall', 'honda f1', 'toyota f1',
  'bar honda', 'jaguar f1', 'force india', 'racing point', 'kick sauber', 'audi f1', 'cadillac f1', 'arrows f1',
  'maserati f1', 'cooper f1', 'wolf f1', 'shadow f1', 'surtees f1', 'stewart f1', 'prost f1', 'super aguri',
];
const SEASONS = Array.from({ length: 2026 - 1950 + 1 }, (_, i) => 1950 + i)
  .filter((y) => y % 2 === 0 || y >= 2010)
  .map((y) => `f1 ${y}`);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getJson(url: string): Promise<any> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.status === 429) { await sleep(5000 * (attempt + 1)); continue; }
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    return res.json();
  }
  throw new Error(`rate limited: ${url}`);
}

const hits = new Map<string, Hit>();

async function sweep(q: string, pages: number): Promise<number> {
  let url: string | null = `${API}?${new URLSearchParams({ type: 'models', q, count: '24' })}`;
  let n = 0;
  for (let p = 0; p < pages && url; p++) {
    const d = await getJson(url);
    for (const m of d.results ?? []) {
      n++;
      const prev = hits.get(m.uid);
      if (prev) { if (!prev.queries.includes(q)) prev.queries.push(q); continue; }
      const thumbs: any[] = m.thumbnails?.images ?? [];
      const mid = thumbs.filter((t) => t.width >= 400).sort((a, b) => a.width - b.width)[0] ?? thumbs[0];
      hits.set(m.uid, {
        uid: m.uid,
        name: m.name ?? '',
        user: m.user?.username ?? '',
        userDisplay: m.user?.displayName ?? '',
        license: m.license?.label ?? null,
        downloadable: !!m.isDownloadable,
        faces: m.faceCount ?? 0,
        glbBytes: m.archives?.glb?.size ?? null,
        textures: m.archives?.glb?.textureCount ?? null,
        likes: m.likeCount ?? 0,
        views: m.viewCount ?? 0,
        published: (m.publishedAt ?? '').slice(0, 10),
        tags: (m.tags ?? []).map((t: any) => t.slug),
        categories: (m.categories ?? []).map((c: any) => c.name),
        description: (m.description ?? '').slice(0, 600),
        viewerUrl: m.viewerUrl,
        embedUrl: m.embedUrl,
        thumb: mid?.url ?? null,
        queries: [q],
      });
    }
    url = d.next;
    await sleep(DELAY_MS);
  }
  return n;
}

// ---- classification -------------------------------------------------------------------------

const F1_RE = /\b(f1|formula\s?(1|one|uno)|grand\s?prix|gp\s?car|monoposto|open[-\s]?wheel)\b/i;
const NOT_F1_RE = /\b(mclaren f1 (gtr|lm|road)|f1 gtr|formula\s?(e|2|3|4|ford|vee|student|sae)|indy\s?car|indycar|nascar|karting?|kart|rally|lmp\d?|le mans|gt3|gte|hypercar|drone)\b/i;
const PART_RE = /\b(steering\s?wheel|helmet|tyres?|tires?|rims?|wheel\s?(set|nut)|engine|gearbox|halo|seat|pit\s?(stop|lane|wall|crew)|garage|track|circuit|trophy|logo|cockpit only|suspension|brake|diffuser only|front wing$|rear wing$|nose\s?cone|mechanic|driver\s?(figure|model)|figurine|keychain|sign|poster|car\s?park|paddock|grandstand)\b/i;
const RIP_RE = /\b(assetto|\bac\b|rfactor|rf2|ams2|automobilista|codemasters|ea\s?sports|f1\s?20\d\d\s?game|f1\s?2[0-5]|gran\s?turismo|gt\s?sport|gt7|forza|iracing|project\s?cars|ripped|rip|extracted|game\s?model|mod|real\s?racing\s?\d?|realracing\d?|asphalt[\s-]?\d+|csr\s?2|f1\s?mobile|gt\s?legends|need\s?for\s?speed)\b/i;
// "Credits: https://sketchfab.com/3d-models/...": a re-upload of another account's model.
const REUPLOAD_RE = /credits?\s*:?\s*https?:\/\/(www\.)?sketchfab\.com\/3d-models\//i;
const WATERMARK_RE = /vecarz\.com/i;

function classify(h: Hit): CatalogRecord {
  const text = `${h.name} ${h.tags.join(' ')}`;
  const full = `${text} ${h.description}`;
  let score = 0;
  if (F1_RE.test(h.name)) score += 3;
  if (h.tags.some((t) => /^(f1|formula-?1|formula-?one|formula1|formulaone|grand-?prix)$/.test(t))) score += 2;
  if (F1_RE.test(h.description)) score += 1;
  const rosterHit = ROSTER.find((r) => r.match?.test(text));
  if (rosterHit) score += 3;
  if (NOT_F1_RE.test(text)) score -= 4;
  if (h.categories.includes('cars-vehicles')) score += 1;

  const kind: CatalogRecord['kind'] = PART_RE.test(h.name) ? 'part' : score >= 3 ? 'car' : 'other';
  const ym = text.match(/\b(19[5-9]\d|20[0-2]\d)\b/);
  const year = ym ? Number(ym[1]) : rosterHit ? rosterHit.year : null;

  const flags: string[] = [];
  if (RIP_RE.test(full)) flags.push('rip-keyword');
  if (WATERMARK_RE.test(full)) flags.push('watermark-site');
  if (REUPLOAD_RE.test(h.description)) flags.push('reupload');
  if (/ai[-\s]?generated|meshy|tripo|hunyuan|trellis|rodin/i.test(full)) flags.push('ai-generated');
  if (h.license && /NoDerivs/i.test(h.license)) flags.push('no-derivatives');
  if (h.license && /NonCommercial/i.test(h.license)) flags.push('non-commercial');
  return { ...h, f1Score: score, kind, year, rosterId: rosterHit?.id ?? null, flags };
}

function flagDuplicates(recs: CatalogRecord[]): void {
  const byFaces = new Map<number, CatalogRecord[]>();
  for (const r of recs) {
    if (r.faces < 5000) continue;
    const list = byFaces.get(r.faces) ?? [];
    list.push(r);
    byFaces.set(r.faces, list);
  }
  for (const list of byFaces.values()) {
    const users = new Set(list.map((r) => r.user));
    if (users.size < 2) continue;
    const licences = new Set(list.map((r) => r.license));
    for (const r of list) {
      r.flags.push(`dup-mesh:${list.filter((o) => o !== r).map((o) => o.user).join('|')}`);
      if (licences.size > 1) r.flags.push('dup-mesh-licence-mismatch');
    }
  }
}

// Volume uploaders: many F1 cars across many eras by one account is a provenance smell, not proof.
function flagVolume(recs: CatalogRecord[]): Map<string, number> {
  const count = new Map<string, number>();
  for (const r of recs) if (r.kind === 'car') count.set(r.user, (count.get(r.user) ?? 0) + 1);
  for (const r of recs) {
    const n = count.get(r.user) ?? 0;
    if (n >= 15) r.flags.push(`volume-uploader:${n}`);
  }
  return count;
}

// ---- report ---------------------------------------------------------------------------------

const mb = (b: number | null) => (b == null ? '—' : `${(b / 1e6).toFixed(1)}`);
const decadeOf = (y: number | null) => (y == null ? 'unknown' : `${Math.floor(y / 10) * 10}s`);
const clean = (r: CatalogRecord) => r.flags.every((f) => f === 'non-commercial');

function report(recs: CatalogRecord[], volume: Map<string, number>): string {
  const cars = recs.filter((r) => r.kind === 'car');
  const dl = cars.filter((r) => r.downloadable);
  const lines: string[] = [];
  lines.push('# F1 model catalogue: Sketchfab sweep', '');
  lines.push(`Generated ${new Date().toISOString().slice(0, 10)} by \`npm run catalog\`. Full data: [research/catalog/sketchfab.json](catalog/sketchfab.json).`);
  lines.push('A flag is a reason to look closer, not proof. A clean record is not proof of provenance either (RESEARCH.md §1.1).', '');
  lines.push(`- Unique models seen: **${recs.length}**; classified as whole F1 cars: **${cars.length}**; downloadable: **${dl.length}**.`);
  lines.push(`- Downloadable cars without any flag except NC: **${dl.filter(clean).length}**.`);
  const dupes = cars.filter((r) => r.flags.some((f) => f.startsWith('dup-mesh:')));
  lines.push(`- Cars sharing an identical face count with another uploader's model: **${dupes.length}**` +
    ` (${dupes.filter((r) => r.flags.includes('dup-mesh-licence-mismatch')).length} with a different licence).`);
  lines.push('');

  lines.push('## By decade (whole cars)', '', '| Decade | Cars | Downloadable | Downloadable, unflagged |', '|---|---|---|---|');
  const decades = [...new Set(cars.map((r) => decadeOf(r.year)))].sort();
  for (const d of decades) {
    const c = cars.filter((r) => decadeOf(r.year) === d);
    lines.push(`| ${d} | ${c.length} | ${c.filter((r) => r.downloadable).length} | ${c.filter((r) => r.downloadable && clean(r)).length} |`);
  }
  lines.push('');

  lines.push('## By licence (downloadable cars)', '', '| Licence | Count |', '|---|---|');
  const lic = new Map<string, number>();
  for (const r of dl) lic.set(r.license ?? 'none', (lic.get(r.license ?? 'none') ?? 0) + 1);
  for (const [k, v] of [...lic].sort((a, b) => b[1] - a[1])) lines.push(`| ${k} | ${v} |`);
  lines.push('');

  lines.push('## Top uploaders of whole F1 cars', '', '| Account | Cars |', '|---|---|');
  for (const [u, n] of [...volume].sort((a, b) => b[1] - a[1]).slice(0, 12)) lines.push(`| ${u} | ${n} |`);
  lines.push('');

  lines.push('## Roster coverage (curated cars)', '', 'Generated roster entries are matched by tools/match-cars.ts instead; see research/car-matches.json.', '');
  for (const r of ROSTER.filter((x) => x.match)) {
    const c = cars.filter((m) => m.rosterId === r.id).sort((a, b) => b.likes - a.likes);
    lines.push(`### ${r.name} (${r.year}): ${c.length} models, ${c.filter((m) => m.downloadable).length} downloadable`, '');
    if (!c.length) { lines.push('_none found_', ''); continue; }
    lines.push('| Model | Account | Licence | DL | Faces | GLB MB | Likes | Flags |', '|---|---|---|---|---|---|---|---|');
    for (const m of c.slice(0, 10)) {
      lines.push(`| [${m.name.replace(/\|/g, '/')}](${m.viewerUrl}) | ${m.user} | ${m.license ?? 'view-only'} | ${m.downloadable ? '✓' : ''} | ${m.faces.toLocaleString('en')} | ${mb(m.glbBytes)} | ${m.likes} | ${m.flags.join(', ')} |`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

// ---- main -----------------------------------------------------------------------------------

async function main(): Promise<void> {
  const plan: Array<[string, number]> = [
    ...GENERAL.map((q): [string, number] => [q, 10]),
    ...DECADES.map((q): [string, number] => [q, 4]),
    ...TEAMS.map((q): [string, number] => [q, 3]),
    ...SEASONS.map((q): [string, number] => [q, 2]),
    ...ROSTER.flatMap((r) => (r.queries ?? []).map((q): [string, number] => [q, 2])),
  ];
  // --extra <wiki-f1-cars.json>: resume from the existing catalogue and search every car title.
  const extraAt = process.argv.indexOf('--extra');
  const reportOnly = process.argv.includes('--report-only'); // re-classify and re-write, no network
  const keepCodes = new Map<string, string[]>(); // query -> chassis codes that make a hit worth keeping
  const resumed = new Set<string>(); // records from earlier runs already passed a filter: keep them
  if (extraAt > 0 || reportOnly) {
    if (existsSync('research/catalog/sketchfab.json')) {
      for (const r of JSON.parse(readFileSync('research/catalog/sketchfab.json', 'utf8'))) { hits.set(r.uid, r); resumed.add(r.uid); }
    }
    plan.length = 0;
    const cars: Array<{ title: string; codes: string[] }> = extraAt > 0 ? JSON.parse(readFileSync(process.argv[extraAt + 1], 'utf8')) : [];
    for (const c of cars) {
      const q = c.title.replace(/\s*\(.*\)\s*$/, '');
      keepCodes.set(q, c.codes);
      plan.push([q, 1]);
    }
  }
  let i = 0;
  for (const [q, pages] of plan) {
    i++;
    try {
      const n = await sweep(q, pages);
      process.stderr.write(`[${i}/${plan.length}] ${q}: ${n} results, ${hits.size} unique\n`);
    } catch (e) {
      process.stderr.write(`[${i}/${plan.length}] ${q}: FAILED ${(e as Error).message}\n`);
    }
  }
  const squashed = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const viaCarQuery = (h: Hit) => h.queries.some((q) => (keepCodes.get(q) ?? []).some((c) => c.length >= 2 && squashed(h.name).includes(c)));
  const recs = [...hits.values()].map(classify).filter((r) => r.f1Score >= 1 || r.rosterId || viaCarQuery(r) || resumed.has(r.uid));
  flagDuplicates(recs);
  const volume = flagVolume(recs);
  recs.sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || b.likes - a.likes);
  mkdirSync('research/catalog', { recursive: true });
  writeFileSync('research/catalog/sketchfab.json', JSON.stringify(recs, null, 1));
  writeFileSync('research/CATALOG.md', report(recs, volume));
  process.stderr.write(`done: ${recs.length} records\n`);
}

await main();
