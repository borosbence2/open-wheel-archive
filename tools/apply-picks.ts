// Expands src/data/picks.json (uid prefix + kind per car) into src/data/models.json using the
// catalogue's metadata. Usage: node tools/apply-picks.ts
import { readFileSync, writeFileSync } from 'node:fs';
import type { ModelFit, ModelSource } from '../src/data/types.ts';

interface Pick { uid: string; kind: 'glb' | 'sketchfab'; flags?: string[]; fit?: ModelFit; cleared?: string }

const picks: { [id: string]: Pick } = JSON.parse(readFileSync('src/data/picks.json', 'utf8'));
const catalog: any[] = JSON.parse(readFileSync('research/catalog/sketchfab.json', 'utf8'));
const out: { [id: string]: ModelSource } = {};

for (const [id, p] of Object.entries(picks)) {
  if (id.startsWith('_')) continue;
  const matches = catalog.filter((m) => m.uid.startsWith(p.uid));
  if (matches.length !== 1) throw new Error(`${id}: uid prefix ${p.uid} matches ${matches.length} models`);
  const m = matches[0];
  out[id] = {
    kind: p.kind,
    uid: m.uid,
    name: m.name,
    author: m.userDisplay || m.user,
    authorUrl: `https://sketchfab.com/${m.user}`,
    license: m.license ?? 'view-only (embed)',
    url: m.viewerUrl.replace('/3d-models/none-', '/3d-models/'),
    flags: [...new Set([...(m.flags as string[]), ...(p.flags ?? [])])],
    ...(p.fit ? { fit: p.fit } : {}),
    ...(p.cleared ? { cleared: p.cleared } : {}),
  };
}
writeFileSync('src/data/models.json', JSON.stringify(out, null, 1));
console.error(`wrote ${Object.keys(out).length} models`);
