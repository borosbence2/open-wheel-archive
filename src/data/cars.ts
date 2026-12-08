// Joins the roster, the Wikipedia infobox facts and the chosen 3D model into one record per car.
import { ROSTER } from './roster.ts';
import infoboxJson from './infobox.json';
import modelsJson from './models.json';
import type { InfoboxEntry, ModelSource } from './types.ts';

export interface Car {
  id: string;
  name: string;
  year: number;
  decade: number;
  constructor: string;
  blurb: string;
  info: InfoboxEntry | null;
  model: ModelSource | null;
}

const infobox = infoboxJson as unknown as { [id: string]: InfoboxEntry };
const models = modelsJson as unknown as { [id: string]: ModelSource };

export const CARS: Car[] = ROSTER.map((r) => ({
  id: r.id,
  name: r.name,
  year: r.year,
  decade: Math.floor(r.year / 10) * 10,
  constructor: r.constructor,
  blurb: r.blurb,
  info: infobox[r.id] ?? null,
  model: models[r.id] ?? null,
})).sort((a, b) => a.year - b.year);

export const carById = (id: string): Car | undefined => CARS.find((c) => c.id === id);
