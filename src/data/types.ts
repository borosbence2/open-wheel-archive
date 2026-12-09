// Shared data types for the app and the tools.

export interface ParsedSpecs {
  wheelbaseMm: number | null;
  lengthMm: number | null;
  weightKg: number | null;
  capacityCc: number | null;
  powerHp: number | null;
  races: number | null;
  wins: number | null;
  poles: number | null;
  fastestLaps: number | null;
  podiums: number | null;
  constructorsTitles: number | null;
  driversTitles: number | null;
}

/** One Wikipedia {{Racing car}} infobox, cleaned to plain text (src/data/infobox.json). */
export interface InfoboxEntry {
  title: string;
  url: string;
  revid: number;
  fields: { [key: string]: string };
  parsed: ParsedSpecs;
}

/** Orientation/scale fix-ups for a downloaded model, applied after auto-fit (see viewer/fit.ts). */
export interface ModelFit {
  /** Extra rotation in degrees, applied before auto-fit (XYZ order). */
  rotateDeg?: [number, number, number];
  /** Flip front/back if auto-fit points the nose the wrong way. */
  flip?: boolean;
  /** Target overall length in metres; defaults to the infobox length or an estimate from the wheelbase. */
  lengthM?: number;
}

/** Where a car's 3D model comes from (src/data/models.json). */
export interface ModelSource {
  /** 'glb' = processed file in public/cars/<id>/model.glb; 'sketchfab' = Viewer API embed (stopgap). */
  kind: 'glb' | 'sketchfab';
  uid: string;
  name: string;
  author: string;
  authorUrl: string;
  license: string;
  url: string;
  /** Sketchfab preview image (their CDN), for timeline cards. */
  thumb?: string;
  /** Provenance flags carried over from the catalogue (RESEARCH.md §1.1). */
  flags: string[];
  fit?: ModelFit;
  /**
   * Set only when the licence clearly allows public web display (self-made, commissioned, or
   * written permission): where that permission is recorded. Uncleared models stay local-only.
   */
  cleared?: string;
}

/** Per-car facts joined from F1DB (src/data/f1db.json, written by tools/f1db.ts). */
export interface F1dbCar {
  chassis: string[];
  seasons: number[];
  /** Seasons where the entry also ran other chassis: drivers and titles there are shared. */
  shared: number[];
  entrants: string[];
  drivers: Array<{ name: string; seasons: number[] }>;
  constructorsTitles: number[];
  driversTitles: Array<{ year: number; name: string }>;
}
