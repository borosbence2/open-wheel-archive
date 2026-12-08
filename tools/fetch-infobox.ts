// Pulls the {{Racing car}} infobox of each roster car from English Wikipedia and writes
// src/data/infobox.json. Facts only; no article prose is copied (Wikipedia text is CC BY-SA).
// Usage: node tools/fetch-infobox.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { ROSTER } from '../src/data/roster.ts';
import type { InfoboxEntry, ParsedSpecs } from '../src/data/types.ts';

const API = 'https://en.wikipedia.org/w/api.php';
const UA = 'f1-viewer-infobox/0.1';

// --- wikitext helpers ----------------------------------------------------------------------

/** Index just past the `}}` that closes the `{{` at `start`. */
function closeBraces(t: string, start: number): number {
  let depth = 0;
  for (let i = start; i < t.length - 1; i++) {
    if (t[i] === '{' && t[i + 1] === '{') { depth++; i++; continue; }
    if (t[i] === '}' && t[i + 1] === '}') { depth--; i++; if (depth === 0) return i + 1; }
  }
  return t.length;
}

/** Split template body on `|` at nesting depth 0 ({{ }}, [[ ]]). */
function splitTop(body: string): string[] {
  const out: string[] = [];
  let cur = '';
  let curly = 0, square = 0;
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2);
    if (two === '{{') { curly++; cur += two; i++; continue; }
    if (two === '}}') { curly--; cur += two; i++; continue; }
    if (two === '[[') { square++; cur += two; i++; continue; }
    if (two === ']]') { square--; cur += two; i++; continue; }
    if (body[i] === '|' && curly === 0 && square === 0) { out.push(cur); cur = ''; continue; }
    cur += body[i];
  }
  out.push(cur);
  return out;
}

function findInfobox(t: string): string | null {
  const m = /\{\{\s*(Infobox[ _]racing[ _]car|Racing[ _]car|Infobox[ _]F1[ _]car)\s*\|/i.exec(t);
  if (!m) return null;
  return t.slice(m.index + 2, closeBraces(t, m.index) - 2);
}

const UNIT_LABEL: { [k: string]: string } = { mm: 'mm', in: 'in', kg: 'kg', lb: 'lb', cc: 'cc', L: 'L', l: 'L', hp: 'hp', bhp: 'bhp', kW: 'kW', PS: 'PS', cuin: 'cu in', m: 'm', ft: 'ft' };

/** Render one template to plain text. Unknown templates disappear. */
function renderTemplate(inner: string): string {
  const parts = splitTop(inner).map((p) => p.trim());
  const name = parts[0].toLowerCase().replace(/_/g, ' ');
  const args = parts.slice(1).filter((p) => !/^\w+\s*=/.test(p)); // positional only
  switch (name) {
    case 'convert': case 'cvt': {
      // {{convert|2413|mm|in}} | {{convert|420|-|440|hp|kW}}
      const [a, b, c, d] = args;
      if (b === '-' || b === 'to' || b === '–' || b === 'and') return `${a}–${c} ${UNIT_LABEL[d] ?? d ?? ''}`.trim();
      return `${a} ${UNIT_LABEL[b] ?? b ?? ''}`.trim();
    }
    case 'small': case 'smaller': case 'nowrap': case 'nobr': case 'abbr': case 'sup': case 'nobold': case 'center': case 'lang':
      return renderText(name === 'lang' ? args[1] ?? '' : args[0] ?? '');
    case 'ubl': case 'unbulleted list': case 'plainlist': case 'flatlist': case 'hlist': case 'plain list':
      return args.map(renderText).join('<br>');
    case 'f1': return 'Formula One';
    case 'gp': case 'f1 gp': return args.join(' ');
    default:
      return '';
  }
}

function renderText(s: string): string {
  let t = s;
  t = t.replace(/<!--[\s\S]*?-->/g, '');
  t = t.replace(/<ref[^>]*\/>/gi, '').replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '');
  // templates, innermost first
  for (let guard = 0; guard < 20 && t.includes('{{'); guard++) {
    t = t.replace(/\{\{([^{}]*)\}\}/g, (_, inner: string) => renderTemplate(inner));
  }
  t = t.replace(/\[\[(?:File|Image):[^\]]*\]\]/gi, '');
  t = t.replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2').replace(/\[\[([^\]]*)\]\]/g, '$1');
  t = t.replace(/\[https?:\/\/\S+\s([^\]]*)\]/g, '$1');
  t = t.replace(/'''?/g, '');
  t = t.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '');
  t = t.replace(/&nbsp;/g, ' ').replace(/&ndash;/g, '–').replace(/&amp;/g, '&');
  t = t.replace(/^\s*\*\s*/gm, '');
  return t.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
}

// --- parsing into numbers -------------------------------------------------------------------

const num = (s: string) => Number(s.replace(/,/g, ''));

function firstQty(text: string | undefined, unit: RegExp): number | null {
  if (!text) return null;
  // Unit is wrapped in a group so alternations like /cc|cm3/ don't split the whole pattern.
  const m = new RegExp(String.raw`(\d[\d,]*(?:\.\d+)?)\s*(?:[–-]\s*[\d,.]+\s*)?(?:` + unit.source + ')', 'i').exec(text);
  return m ? num(m[1]) : null;
}

function firstInt(text: string | undefined): number | null {
  if (!text) return null;
  // Skip digits glued to letters ("BT46: 2" must give 2, not 46).
  const m = /(?<![A-Za-z\d])\d+/.exec(text.replace(/,/g, ''));
  return m ? Number(m[0]) : null;
}

function parse(f: { [k: string]: string }): ParsedSpecs {
  const get = (...keys: string[]) => keys.map((k) => f[k]).find((v) => v && v.length) ?? undefined;
  let wheelbase = firstQty(get('wheelbase'), /mm/);
  if (wheelbase == null) { const inch = firstQty(get('wheelbase'), /in/); if (inch != null) wheelbase = Math.round(inch * 25.4); }
  let weight = firstQty(get('weight'), /kg/);
  if (weight == null) { const lb = firstQty(get('weight'), /lb/); if (lb != null) weight = Math.round(lb * 0.4536); }
  const capacityText = get('capacity');
  let capacity = firstQty(capacityText, /cc|cm3|cm³/);
  if (capacity == null) { const l = firstQty(capacityText, /L\b|litre|liter/); if (l != null) capacity = Math.round(l * 1000); }
  let length = firstQty(get('length'), /mm/);
  if (length == null) { const m = firstQty(get('length'), /m\b/); if (m != null) length = Math.round(m * 1000); }
  const hpMatch = /([\d,]+)(?:\s*[–-]\s*([\d,]+))?\s*(?:b?hp|PS|cv)/i.exec(get('power') ?? '');
  return {
    wheelbaseMm: wheelbase,
    lengthMm: length,
    weightKg: weight,
    capacityCc: capacity,
    powerHp: hpMatch ? num(hpMatch[2] ?? hpMatch[1]) : null,
    races: firstInt(get('races')),
    wins: firstInt(get('wins')),
    poles: firstInt(get('poles')),
    fastestLaps: firstInt(get('fastest_laps', 'fastest laps')),
    podiums: firstInt(get('podiums')),
    constructorsTitles: firstInt(get('constructors_championships', 'cons champ', 'constructors championships')),
    driversTitles: firstInt(get('drivers_championships', 'drivers champ', 'drivers championships')),
  };
}

// --- main -------------------------------------------------------------------------------------

async function main(): Promise<void> {
  const titles = ROSTER.map((r) => r.wiki);
  const url = `${API}?${new URLSearchParams({
    action: 'query', prop: 'revisions', rvprop: 'content|ids', rvslots: 'main', format: 'json',
    formatversion: '2', redirects: '1', titles: titles.join('|'),
  })}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status}`);
  const d: any = await res.json();
  // Map requested title -> final page title through normalisations and redirects.
  const alias = new Map<string, string>();
  for (const n of d.query.normalized ?? []) alias.set(n.from, n.to);
  for (const r of d.query.redirects ?? []) alias.set(r.from, r.to);
  const resolve = (t: string) => { let x = t; for (let i = 0; i < 4 && alias.has(x); i++) x = alias.get(x)!; return x; };
  const pages = new Map<string, any>((d.query.pages as any[]).map((p) => [p.title, p]));

  const out: { [id: string]: InfoboxEntry } = {};
  for (const r of ROSTER) {
    const page = pages.get(resolve(r.wiki));
    if (!page || page.missing) { console.error(`MISSING page: ${r.wiki}`); continue; }
    const text: string = page.revisions[0].slots.main.content;
    const box = findInfobox(text);
    if (!box) { console.error(`NO INFOBOX: ${page.title}`); continue; }
    const fields: { [k: string]: string } = {};
    for (const part of splitTop(box).slice(1)) {
      const eq = part.indexOf('=');
      if (eq < 0) continue;
      const key = part.slice(0, eq).trim().toLowerCase();
      const val = renderText(part.slice(eq + 1));
      // Editors leave "NNNN mm" placeholders for values not yet published.
      if (val && !/\bN{2,}\b/.test(val)) fields[key] = val;
    }
    delete fields.image; delete fields.caption;
    out[r.id] = {
      title: page.title,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
      revid: page.revisions[0].revid,
      fields,
      parsed: parse(fields),
    };
    const p = out[r.id].parsed;
    console.error(`${r.id.padEnd(16)} wb=${p.wheelbaseMm} len=${p.lengthMm} kg=${p.weightKg} cc=${p.capacityCc} hp=${p.powerHp} races=${p.races} wins=${p.wins} poles=${p.poles}`);
  }
  mkdirSync('src/data', { recursive: true });
  writeFileSync('src/data/infobox.json', JSON.stringify(out, null, 1));
}

await main();
