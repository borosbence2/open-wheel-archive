// The candidate roster (MILESTONES.md), shared by the app and the tools.
// `wiki` is the English Wikipedia article title used by fetch-infobox.ts.
export interface RosterEntry {
  id: string;
  name: string;
  year: number;
  constructor: string;
  wiki: string;
  /** Search terms and name pattern used by the catalogue sweep (curated entries only). */
  queries?: string[];
  match?: RegExp;
  /** Hand-written; generated entries get an automatic summary from the infobox instead. */
  blurb?: string;
}

import extraJson from './roster-extra.json' with { type: 'json' };

/** Curated, hand-written entries; generated ones (tools/extend-roster.ts) are appended below. */
const CURATED: RosterEntry[] = [
  {
    id: 'alfa-romeo-158', name: 'Alfa Romeo 158 "Alfetta"', year: 1950, constructor: 'Alfa Romeo',
    wiki: 'Alfa Romeo 158/159 Alfetta', queries: ['Alfa Romeo 158', 'Alfetta 159', 'Alfa Romeo 159 Alfetta'],
    match: /\b(158|159)\b.*alf|alfetta|alf.*\b(158|159)\b/i,
    blurb: 'A supercharged 1.5-litre straight-eight designed before the war. It won the first World Championship race and the first two titles.',
  },
  {
    id: 'ferrari-375', name: 'Ferrari 375 F1', year: 1951, constructor: 'Ferrari',
    wiki: 'Ferrari 375 F1', queries: ['Ferrari 375 F1', 'Ferrari 375'],
    match: /ferrari\s?375/i,
    blurb: 'A 4.5-litre unsupercharged V12 against the Alfettas\' superchargers. González beat them at Silverstone in 1951 for Ferrari\'s first World Championship win.',
  },
  {
    id: 'mercedes-w196', name: 'Mercedes-Benz W196', year: 1954, constructor: 'Mercedes-Benz',
    wiki: 'Mercedes-Benz W196', queries: ['Mercedes W196', 'W196 Monza', 'W196 streamliner'],
    match: /w\s?196(?!s)/i,
    blurb: 'Raced both as a fully enclosed streamliner and as an open-wheeler. Desmodromic valves and fuel injection took Fangio to two titles.',
  },
  {
    id: 'maserati-250f', name: 'Maserati 250F', year: 1957, constructor: 'Maserati',
    wiki: 'Maserati 250F', queries: ['Maserati 250F'],
    match: /250\s?f\b/i,
    blurb: 'The definitive front-engined Grand Prix car, a favourite of privateers for years. Fangio won his fifth title in one in 1957.',
  },
  {
    id: 'cooper-t51', name: 'Cooper T51', year: 1959, constructor: 'Cooper',
    wiki: 'Cooper T51', queries: ['Cooper T51', 'Cooper Climax', 'Cooper T53'],
    match: /cooper.*t\s?5[13]|t5[13].*cooper|cooper climax/i,
    blurb: 'The car that put the engine behind the driver. Brabham\'s 1959 title made every front-engined car obsolete.',
  },
  {
    id: 'ferrari-156', name: 'Ferrari 156 "Sharknose"', year: 1961, constructor: 'Ferrari',
    wiki: 'Ferrari 156 F1', queries: ['Ferrari 156 sharknose', 'Ferrari 156 F1', 'sharknose'],
    match: /sharknose|shark nose|ferrari.*\b156\b/i,
    blurb: 'Ferrari arrived ready for the new 1.5-litre formula and dominated 1961. No original survives; all were scrapped.',
  },
  {
    id: 'lotus-25', name: 'Lotus 25', year: 1962, constructor: 'Lotus',
    wiki: 'Lotus 25', queries: ['Lotus 25', 'Lotus 33', 'Jim Clark Lotus'],
    match: /lotus\s?(type\s?)?(25|33)\b/i,
    blurb: 'Chapman\'s first fully stressed monocoque in F1: stiffer, lighter and narrower than spaceframe cars. Clark won the 1963 title in it.',
  },
  {
    id: 'brm-p261', name: 'BRM P261', year: 1964, constructor: 'BRM',
    wiki: 'BRM P261', queries: ['BRM P261', 'BRM F1'],
    match: /brm\s?p?\s?261/i,
    blurb: 'A monocoque with a high-revving 1.5-litre V8. Hill was runner-up in it twice, and Stewart won his first Grand Prix in one at Monza in 1965.',
  },
  {
    id: 'honda-ra272', name: 'Honda RA272', year: 1965, constructor: 'Honda',
    wiki: 'Honda RA272', queries: ['Honda RA272', 'Honda F1 1965'],
    match: /ra\s?27[12]/i,
    blurb: 'A transversely mounted 1.5-litre V12 that revved past 12,000 rpm. Ginther won the 1965 Mexican race, the first win for a Japanese car.',
  },
  {
    id: 'lotus-49', name: 'Lotus 49', year: 1967, constructor: 'Lotus',
    wiki: 'Lotus 49', queries: ['Lotus 49', 'Lotus 49B', 'Lotus 49C'],
    match: /lotus\s?(type\s?)?49/i,
    blurb: 'The Cosworth DFV bolted straight on as a stressed member. The 1968 car grew high wings, and its Gold Leaf colours marked the start of sponsor liveries.',
  },
  {
    id: 'lotus-72', name: 'Lotus 72', year: 1970, constructor: 'Lotus',
    wiki: 'Lotus 72', queries: ['Lotus 72', 'Lotus 72D', 'JPS Lotus'],
    match: /lotus\s?(type\s?)?72/i,
    blurb: 'Wedge nose, side radiators and inboard brakes. It raced for six seasons and won three constructors\' titles.',
  },
  {
    id: 'mclaren-m23', name: 'McLaren M23', year: 1974, constructor: 'McLaren',
    wiki: 'McLaren M23', queries: ['McLaren M23', 'Fittipaldi McLaren', 'James Hunt McLaren'],
    match: /\bm\s?23\b/i,
    blurb: 'A wedge-shaped DFV car that stayed competitive for five seasons. It carried Fittipaldi to the 1974 title and Hunt to the 1976 title.',
  },
  {
    id: 'tyrrell-p34', name: 'Tyrrell P34', year: 1976, constructor: 'Tyrrell',
    wiki: 'Tyrrell P34', queries: ['Tyrrell P34', 'six wheeler F1'],
    match: /p\s?34|six.?wheel/i,
    blurb: 'Four small front wheels to cut frontal area. It won in Sweden in 1976 and remains the only six-wheeler to win a Grand Prix.',
  },
  {
    id: 'ferrari-312t', name: 'Ferrari 312T', year: 1975, constructor: 'Ferrari',
    wiki: 'Ferrari 312T', queries: ['Ferrari 312T', 'Ferrari 312 T2', 'Niki Lauda Ferrari'],
    match: /312\s?t/i,
    blurb: 'A transverse gearbox and a flat-12 engine. It gave Lauda his 1975 title and Ferrari four constructors\' crowns in five years.',
  },
  {
    // Was the Lotus 79; no usable 79 model exists (2026-12-08 sweep), so its predecessor stands in.
    id: 'lotus-78', name: 'Lotus 78', year: 1977, constructor: 'Lotus',
    wiki: 'Lotus 78', queries: ['Lotus 78', 'Lotus 79', 'Mario Andretti Lotus'],
    match: /lotus\s?(type\s?)?(78|79)\b/i,
    blurb: 'The first ground-effect car: sidepods shaped like inverted wings, sealed by skirts. Andretti won four races with it in 1977.',
  },
  {
    id: 'brabham-bt46b', name: 'Brabham BT46B "fan car"', year: 1978, constructor: 'Brabham',
    wiki: 'Brabham BT46', queries: ['Brabham BT46B', 'Brabham fan car', 'Brabham BT46'],
    match: /bt\s?46|fan\s?car/i,
    blurb: 'An engine-driven fan pulled air from under the car. It won its only race and was withdrawn straight away.',
  },
  {
    id: 'mclaren-mp4-4', name: 'McLaren MP4/4', year: 1988, constructor: 'McLaren',
    wiki: 'McLaren MP4/4', queries: ['McLaren MP4/4', 'MP4/4 Senna', 'McLaren 1988'],
    match: /mp\s?4\s?[\/\-_ ]?\s?4\b(?![\/\-_]?\d)|mp44\b/i,
    blurb: 'Honda turbo power in a low-line chassis. It won 15 of 16 races in 1988 with Senna and Prost.',
  },
  {
    id: 'williams-fw14b', name: 'Williams FW14B', year: 1992, constructor: 'Williams',
    wiki: 'Williams FW14', queries: ['Williams FW14B', 'Williams FW14', 'Mansell Williams 1992'],
    match: /fw\s?14/i,
    blurb: 'Active suspension, traction control and semi-automatic gears. Mansell clinched the 1992 title by August.',
  },
  {
    id: 'ferrari-f2004', name: 'Ferrari F2004', year: 2004, constructor: 'Ferrari',
    wiki: 'Ferrari F2004', queries: ['Ferrari F2004', 'Schumacher Ferrari 2004'],
    match: /f\s?2004/i,
    blurb: 'Peak V10 era. Schumacher won 13 races and his seventh title.',
  },
  {
    id: 'brawn-bgp-001', name: 'Brawn BGP 001', year: 2009, constructor: 'Brawn',
    wiki: 'Brawn BGP 001', queries: ['Brawn BGP 001', 'Brawn GP 2009'],
    match: /brawn|bgp\s?001/i,
    blurb: 'Built from the ruins of Honda. The double diffuser carried a one-season team to both titles.',
  },
  {
    id: 'red-bull-rb9', name: 'Red Bull RB9', year: 2013, constructor: 'Red Bull',
    wiki: 'Red Bull RB9', queries: ['Red Bull RB9', 'Vettel 2013'],
    match: /rb\s?9\b/i,
    blurb: 'The last of the V8 era. Vettel won nine races in a row to take his fourth straight title.',
  },
  {
    id: 'mercedes-w11', name: 'Mercedes-AMG F1 W11', year: 2020, constructor: 'Mercedes',
    wiki: 'Mercedes-AMG F1 W11 EQ Performance', queries: ['Mercedes W11', 'Mercedes F1 2020', 'W11 EQ Performance'],
    match: /\bw\s?11\b/i,
    blurb: 'Often called the most dominant car of the hybrid era. Dual-axis steering let the driver change toe on the straights.',
  },
  {
    id: 'red-bull-rb19', name: 'Red Bull RB19', year: 2023, constructor: 'Red Bull',
    wiki: 'Red Bull Racing RB19', queries: ['Red Bull RB19', 'RB19 Verstappen'],
    match: /rb\s?19/i,
    blurb: 'Ground effect perfected. It won 21 of 22 races, the best single-season record in F1 history.',
  },
  {
    id: 'mercedes-w17', name: 'Mercedes-AMG F1 W17', year: 2026, constructor: 'Mercedes',
    wiki: 'Mercedes W17', queries: ['Mercedes W17', 'F1 2026 Mercedes', '2026 F1 car'],
    match: /\bw\s?17\b/i,
    blurb: 'Built to the 2026 rules: active aero, a near 50/50 electric power split, and smaller, lighter cars.',
  },
];

export const ROSTER: RosterEntry[] = [...CURATED, ...(extraJson as RosterEntry[])];
