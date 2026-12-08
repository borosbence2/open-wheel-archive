// Right-hand panel: headline numbers, spec sheet, and where the data and model came from.
import type { Car } from '../data/cars.ts';
import type { ModelSource } from '../data/types.ts';
import { h, clear } from './dom.ts';

const FLAG_TEXT: { [prefix: string]: string } = {
  'dup-mesh-licence-mismatch': 'Same mesh uploaded elsewhere under a different licence',
  'dup-mesh': 'Identical mesh uploaded by another account',
  'near-dup-mesh': 'Near-identical meshes uploaded by other accounts',
  'game-asset-names': 'File contains material names from a mobile racing game (CSR2)',
  'tobacco-livery': 'Tobacco sponsor branding (to be blanked before any public release)',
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

export function renderPanel(root: HTMLElement, car: Car): void {
  clear(root);
  const f = car.info?.fields ?? {};

  root.append(
    h('div.panel-head', null,
      h('div.panel-year', null, `${car.year} · ${car.constructor}`),
      h('h1.panel-title', null, car.name),
      h('p.panel-blurb', null, car.blurb),
    ),
  );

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

  if (f.drivers) {
    root.append(h('section.panel-section', null, h('h2', null, 'Drivers'),
      h('div.chips', null, ...f.drivers.split(/\n|,\s(?=[A-Z])/).map((d) => d.trim()).filter(Boolean).map((d) => h('span.chip', null, d)))));
  }

  root.append(renderSources(car));
}

function renderSources(car: Car): HTMLElement {
  const sec = h('section.panel-section.sources', null, h('h2', null, 'Sources'));
  if (car.info) {
    sec.append(h('p', null, 'Specs and record: ',
      h('a', { href: `${car.info.url}?oldid=${car.info.revid}`, target: '_blank', rel: 'noopener' }, `Wikipedia, "${car.info.title}"`),
      ' (facts from the infobox).'));
  }
  sec.append(modelCredit(car.model));
  return sec;
}

export function modelCredit(m: ModelSource | null): HTMLElement {
  if (!m) return h('p.muted', null, 'No 3D model found for this car yet.');
  const p = h('div.credit', null,
    h('p', null, '3D model: ',
      h('a', { href: m.url, target: '_blank', rel: 'noopener' }, `"${m.name}"`), ' by ',
      h('a', { href: m.authorUrl, target: '_blank', rel: 'noopener' }, m.author),
      `, ${m.license}.`),
  );
  if (m.cleared) {
    p.append(h('p.muted', null, `Cleared for public display: ${m.cleared}`));
    return p;
  }
  const flags = m.flags.filter((f) => !f.startsWith('dup-mesh:') || !m.flags.includes('dup-mesh-licence-mismatch'));
  p.append(h('p.provenance', null, 'Provenance not verified', flags.length ? ':' : '.'));
  if (flags.length) p.append(h('ul.flags', null, ...flags.map((f) => h('li', null, flagLabel(f)))));
  return p;
}
