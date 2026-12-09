// Right-hand panel: headline numbers, spec sheet, and where the data and model came from.
import type { Car } from '../data/cars.ts';
import type { ModelSource } from '../data/types.ts';
import { h, clear } from './dom.ts';
import { Lightbox, renderGallery, renderHero, renderLinks, renderReferences } from './media.ts';

let lightbox: Lightbox | null = null;

const FLAG_TEXT: { [prefix: string]: string } = {
  'dup-mesh-licence-mismatch': 'Same mesh uploaded elsewhere under a different licence',
  'dup-mesh': 'Identical mesh uploaded by another account',
  'near-dup-mesh': 'Near-identical meshes uploaded by other accounts',
  reupload: 'Re-upload crediting another Sketchfab model',
  'game-asset-names': 'File contains material names from a mobile racing game (CSR2)',
  stylised: 'Stylised rather than scale-accurate',
  'rip-keyword': 'Mentions a game or sim (possible rip)',
  'watermark-site': 'Carries a third-party site watermark',
  'volume-uploader': 'Account uploads many F1 cars across eras',
  'ai-generated': 'Possibly AI-generated',
  'non-commercial': 'Non-commercial licence',
  'no-derivatives': 'No-derivatives licence',
};

function flagLabel(flag: string): string {
  const key = Object.keys(FLAG_TEXT).find((k) => flag === k || flag.startsWith(`${k}:`));
  return key ? FLAG_TEXT[key] : flag;
}

/** "2 (1954, 1955)" -> ["2", "1954, 1955"]. */
function splitHeadline(text: string | undefined): [string, string] {
  if (!text) return ['—', ''];
  const first = text.split('\n')[0];
  const m = /^(\d+)\s*(.*)$/.exec(first.replace(/,(?=\d{3})/g, ''));
  if (!m) return [first.length < 6 ? first : '—', first.length < 6 ? '' : first];
  return [m[1], m[2].replace(/^\((.*)\)$/, '$1')];
}

/** Infobox lists are newline-separated; a line starting with "(" qualifies the previous one. */
const flat = (s: string) => s.replace(/\n(?=\()/g, ' ').replace(/\n/g, ', ').replace(/,\s*$/, '');

function joinParts(...parts: (string | undefined)[]): string | undefined {
  const xs = parts.filter((p): p is string => !!p && p.trim().length > 0).map(flat);
  return xs.length ? xs.join(' · ') : undefined;
}

export function renderPanel(root: HTMLElement, car: Car, shownAs?: 'glb' | 'embed'): void {
  clear(root);
  const f = car.info?.fields ?? {};

  root.append(
    h('div.panel-head', null,
      h('div.panel-year', null, `${car.year} · ${car.constructor}`),
      h('h1.panel-title', null, car.name),
      h('p.panel-blurb', null, car.blurb),
    ),
  );
  const openPhoto = (i: number) => {
    lightbox ??= new Lightbox();
    lightbox.open(car.media?.photos ?? [], i);
  };
  const hero = renderHero(car, openPhoto);
  if (hero) root.append(hero);

  const tiles: Array<[string, string | undefined]> = [
    ['Races', f.races], ['Wins', f.wins], ['Poles', f.poles], ['Fastest laps', f.fastest_laps],
    ['Podiums', f.podiums], ["Constructors' titles", f.constructors_championships], ["Drivers' titles", f.drivers_championships],
  ];
  const tileEls = tiles.filter(([, v]) => v).map(([label, v]) => {
    const [big, sub] = splitHeadline(v);
    return h('div.tile', { title: v?.replace(/\n/g, ' · ') }, h('div.tile-value', null, big), h('div.tile-label', null, label), sub ? h('div.tile-sub', null, sub) : null);
  });
  if (tileEls.length) root.append(h('div.tiles', null, ...tileEls));

  const specs: Array<[string, string | undefined]> = [
    ['Designer', f.designer],
    ['Chassis', f.chassis],
    ['Engine', joinParts(f.engine_name, f.configuration, f.capacity, f.aspiration, f.engine_position)],
    ['Power', f.power],
    ['Gearbox', joinParts(f.gearbox_name, f.gears, f.transmission_type)],
    ['Weight', f.weight],
    ['Wheelbase', f.wheelbase],
    ['Track', f.track],
    ['Dimensions', joinParts(f.length && `L ${f.length}`, f.width && `W ${f.width}`, f.height && `H ${f.height}`)],
    ['Suspension', joinParts(f.front_suspension && `F: ${f.front_suspension}`, f.rear_suspension && `R: ${f.rear_suspension}`)],
    ['Tyres', f.tyres],
    ['Fuel', f.fuel],
    ['Debut', f.debut],
  ];
  const rows = specs.filter(([, v]) => v).map(([k, v]) => h('div.spec-row', null, h('dt', null, k), h('dd', null, flat(v!))));
  if (rows.length) root.append(h('section.panel-section', null, h('h2', null, 'Specifications'), h('dl.specs', null, ...rows)));

  const gallery = renderGallery(car, openPhoto);
  if (gallery) root.append(gallery);
  if (car.f1db) root.append(renderSeasons(car));
  else if (f.drivers) {
    root.append(h('section.panel-section', null, h('h2', null, 'Drivers'),
      h('div.chips', null, ...f.drivers.split(/\n|,\s(?=[A-Z])/).map((d) => d.trim()).filter(Boolean).map((d) => h('span.chip', null, d)))));
  }

  const refs = renderReferences(car);
  if (refs) root.append(refs);
  root.append(renderSources(car, shownAs));
}

/** "1967, 1968, 1969, 1970" -> "1967–1970"; gaps stay separate. */
function yearRanges(years: number[]): string {
  const ys = [...new Set(years)].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < ys.length; i++) {
    let j = i;
    while (j + 1 < ys.length && ys[j + 1] === ys[j] + 1) j++;
    out.push(j > i ? `${ys[i]}–${ys[j]}` : `${ys[i]}`);
    i = j;
  }
  return out.join(', ');
}

/** Seasons, titles and drivers from F1DB. Titles in shared seasons get an asterisk. */
function renderSeasons(car: Car): HTMLElement {
  const db = car.f1db!;
  const mark = (y: number) => (db.shared.includes(y) ? `${y}*` : `${y}`);
  const rows: Array<[string, string]> = [['Seasons', yearRanges(db.seasons)]];
  if (db.constructorsTitles.length) rows.push(["Constructors' title", db.constructorsTitles.map(mark).join(', ')]);
  if (db.driversTitles.length) rows.push(["Drivers' title", db.driversTitles.map((t) => `${mark(t.year)} ${t.name}`).join(', ')]);
  if (db.entrants.length) rows.push(['Entrants', db.entrants.join(', ')]);
  const sec = h('section.panel-section', null, h('h2', null, 'Seasons and drivers'),
    h('dl.specs', null, ...rows.map(([k, v]) => h('div.spec-row', null, h('dt', null, k), h('dd', null, v)))),
    h('div.chips', null, ...db.drivers.map((d) => h('span.chip', { title: d.seasons.join(', ') }, d.name, h('span.chip-years', null, ` ${yearRanges(d.seasons)}`)))),
  );
  const sharedTitle = db.constructorsTitles.some((y) => db.shared.includes(y)) || db.driversTitles.some((t) => db.shared.includes(t.year));
  if (sharedTitle) {
    sec.append(h('p.muted.footnote', null, '* The team also raced another chassis that season, so the title was not won by this car alone.'));
  } else if (db.shared.length) {
    sec.append(h('p.muted.footnote', null, `In ${yearRanges(db.shared)} the team also raced another chassis; some of those drivers may not have driven this one.`));
  }
  return sec;
}

function renderSources(car: Car, shownAs?: 'glb' | 'embed'): HTMLElement {
  const sec = h('section.panel-section.sources', null, h('h2', null, 'Sources and links'), renderLinks(car));
  if (car.info) {
    sec.append(h('p', null, 'Specs and record: ',
      h('a', { href: `${car.info.url}?oldid=${car.info.revid}`, target: '_blank', rel: 'noopener' }, `Wikipedia, "${car.info.title}"`),
      ' (facts from the infobox).'));
  }
  if (car.f1db) {
    sec.append(h('p', null, 'Seasons, drivers and titles: ',
      h('a', { href: 'https://github.com/f1db/f1db', target: '_blank', rel: 'noopener' }, 'F1DB'), ', ',
      h('a', { href: 'https://creativecommons.org/licenses/by/4.0/', target: '_blank', rel: 'noopener license' }, 'CC BY 4.0'), '.'));
  }
  sec.append(modelCredit(car.model, shownAs));
  return sec;
}

const LICENCE_URL: { [label: string]: string } = {
  'CC Attribution': 'https://creativecommons.org/licenses/by/4.0/',
  'CC Attribution-ShareAlike': 'https://creativecommons.org/licenses/by-sa/4.0/',
  'CC Attribution-NoDerivs': 'https://creativecommons.org/licenses/by-nd/4.0/',
  'CC Attribution-NonCommercial': 'https://creativecommons.org/licenses/by-nc/4.0/',
  'CC Attribution-NonCommercial-ShareAlike': 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
  'CC Attribution-NonCommercial-NoDerivs': 'https://creativecommons.org/licenses/by-nc-nd/4.0/',
  'CC0 Public Domain': 'https://creativecommons.org/publicdomain/zero/1.0/',
};

/** Credit line: title, author, licence (linked), changes made. CC BY asks for all four. */
export function modelCredit(m: ModelSource | null, shownAs?: 'glb' | 'embed'): HTMLElement {
  if (!m) return h('p.muted', null, 'No 3D model found for this car yet.');
  const licUrl = LICENCE_URL[m.license];
  const p = h('div.credit', null,
    h('p', null, '3D model: ',
      h('a', { href: m.url, target: '_blank', rel: 'noopener' }, `"${m.name}"`), ' by ',
      h('a', { href: m.authorUrl, target: '_blank', rel: 'noopener' }, m.author), ', ',
      licUrl ? h('a', { href: licUrl, target: '_blank', rel: 'noopener license' }, m.license) : m.license, '.'),
  );
  if (shownAs === 'glb') {
    p.append(h('p.muted', null, 'Changes: optimised for this viewer (mesh simplified where needed, textures re-encoded as WebP, stray objects removed).'));
  }
  if (m.cleared) {
    p.append(h('p.cleared', null, `Cleared for public display: ${m.cleared}`));
    return p;
  }
  const flags = m.flags.filter((f) => !f.startsWith('dup-mesh:') || !m.flags.includes('dup-mesh-licence-mismatch'));
  p.append(h('p.provenance', null, 'Provenance not verified', flags.length ? ':' : '.'));
  if (flags.length) p.append(h('ul.flags', null, ...flags.map((f) => h('li', null, flagLabel(f)))));
  return p;
}
