// Joins the roster, the Wikipedia infobox facts and the chosen 3D model into one record per car.
import { ROSTER } from './roster.ts';
import infoboxJson from './infobox.json';
import modelsJson from './models.json';
import f1dbJson from './f1db.json';
import mediaJson from './media.json';
import type { CarMedia, F1dbCar, InfoboxEntry, ModelSource } from './types.ts';

export interface Car {
  id: string;
  name: string;
  year: number;
  decade: number;
  constructor: string;
  blurb: string;
  info: InfoboxEntry | null;
  model: ModelSource | null;
  f1db: F1dbCar | null;
  media: CarMedia | null;
  /** Won a constructors' or drivers' title (infobox, or F1DB in a season it raced alone). */
  champion: boolean;
}

const infobox = infoboxJson as unknown as { [id: string]: InfoboxEntry };
const models = modelsJson as unknown as { [id: string]: ModelSource };
const f1db = f1dbJson as unknown as { [id: string]: F1dbCar };
const media = mediaJson as unknown as { [id: string]: CarMedia };

const own = (o: { [k: string]: string }, k: string): string | undefined => (Object.hasOwn(o, k) ? o[k] : undefined);
// Templates that render to nothing can leave stray separators: ", 90° V10" or "Tipo 051 ,".
const firstLine = (s: string | undefined) => s?.split('\n')[0].replace(/\s+,/g, ',').replace(/^[,;\s]+|[,;\s]+$/g, '');

/** One factual sentence or two from the infobox, for cars without a hand-written blurb. */
function summary(info: InfoboxEntry | null): string {
  if (!info) return '';
  const f = info.fields;
  const p = info.parsed;
  const out: string[] = [];
  const designers = (own(f, 'designer') ?? '').split('\n').filter((l) => l && !l.startsWith('(')).slice(0, 2)
    .map((l) => l.replace(/\s*\(.*\)\s*$/, '').replace(/,\s*$/, ''));
  if (designers.length) out.push(`Designed by ${designers.join(' and ')}.`);
  const engine = firstLine(own(f, 'engine_name'));
  const config = firstLine(own(f, 'configuration'));
  if (engine) out.push(`${engine}${config && !engine.includes(config) ? ` ${config}` : ''} power.`);
  if (p.races) {
    out.push(`${p.wins ?? 0} ${p.wins === 1 ? 'win' : 'wins'} and ${p.poles ?? 0} ${p.poles === 1 ? 'pole' : 'poles'} from ${p.races} ${p.races === 1 ? 'race' : 'races'}.`);
  }
  return out.join(' ');
}

export const CARS: Car[] = ROSTER.map((r) => {
  const info = infobox[r.id] ?? null;
  const db = f1db[r.id] ?? null;
  const soloTitle = !!db && [...db.constructorsTitles, ...db.driversTitles.map((t) => t.year)].some((y) => !db.shared.includes(y));
  return {
    id: r.id,
    name: r.name,
    year: r.year,
    decade: Math.floor(r.year / 10) * 10,
    constructor: r.constructor,
    blurb: r.blurb ?? summary(info),
    info,
    model: models[r.id] ?? null,
    f1db: db,
    media: media[r.id] ?? null,
    champion: (info?.parsed.constructorsTitles ?? 0) > 0 || (info?.parsed.driversTitles ?? 0) > 0 || soloTitle,
  };
}).sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));

export const carById = (id: string): Car | undefined => CARS.find((c) => c.id === id);
