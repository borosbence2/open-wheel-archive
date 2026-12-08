// Downloads the GLB of every pick with kind 'glb' (or only the car ids given as arguments)
// through Sketchfab's Download API, with a provenance record next to each file.
// Usage: node tools/sketchfab-download.ts [car-id ...]
//
// Needs your Sketchfab API token (sketchfab.com → Settings → Password & API), read from the
// SKETCHFAB_API_TOKEN environment variable or the file ~/.sketchfab-token. Never commit it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { ModelSource } from '../src/data/types.ts';

const tokenFile = join(homedir(), '.sketchfab-token');
const token = (process.env.SKETCHFAB_API_TOKEN ?? (existsSync(tokenFile) ? readFileSync(tokenFile, 'utf8') : '')).trim();
if (!token) {
  console.error(`No token: set SKETCHFAB_API_TOKEN or put it in ${tokenFile}`);
  process.exit(1);
}

const models: { [id: string]: ModelSource } = JSON.parse(readFileSync('src/data/models.json', 'utf8'));
const only = process.argv.slice(2);
const todo = Object.entries(models).filter(([id, m]) => (only.length ? only.includes(id) : m.kind === 'glb'));

async function api(path: string, auth: boolean): Promise<any> {
  const res = await fetch(`https://api.sketchfab.com/v3${path}`, {
    headers: auth ? { Authorization: `Token ${token}` } : {},
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${path}`);
  return res.json();
}

for (const [id, m] of todo) {
  // One directory per download: downloaded files are untrusted data and stay isolated.
  const dir = join('raw', id, m.uid);
  const out = join(dir, 'model.glb');
  if (existsSync(out)) { console.error(`${id}: already downloaded`); continue; }
  mkdirSync(dir, { recursive: true });
  try {
    const meta = await api(`/models/${m.uid}`, false);
    const links = await api(`/models/${m.uid}/download`, true);
    if (!links.glb?.url) throw new Error(`no GLB archive offered (formats: ${Object.keys(links).join(', ')})`);
    console.error(`${id}: downloading ${(links.glb.size / 1e6).toFixed(1)} MB`);
    const res = await fetch(links.glb.url);
    if (!res.ok) throw new Error(`download ${res.status}`);
    writeFileSync(out, Buffer.from(await res.arrayBuffer()));
    writeFileSync(join(dir, 'provenance.json'), JSON.stringify({
      carId: id,
      uid: m.uid,
      name: meta.name,
      author: meta.user?.username,
      authorDisplay: meta.user?.displayName,
      license: meta.license,
      viewerUrl: meta.viewerUrl,
      publishedAt: meta.publishedAt,
      downloadedAt: new Date().toISOString(),
      glbBytes: links.glb.size,
      flags: m.flags,
    }, null, 1));
  } catch (e) {
    console.error(`${id}: FAILED ${(e as Error).message}`);
  }
  await new Promise((r) => setTimeout(r, 1000));
}
