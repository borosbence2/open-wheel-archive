// Writes public/cars/manifest.json from whatever model.glb files exist under public/cars/.
// The app only loads cars listed there (with ?v=<hash> for cache-busting), so:
//   - locally, every model built by build-assets.ts shows up;
//   - in CI (GitHub Pages), only models committed on purpose do (see .gitignore and README).
// Usage: node tools/manifest.ts   (also run by build-assets.ts and `npm run build`)
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export function writeManifest(carsDir = join('public', 'cars')): number {
  const manifest: { [car: string]: { hash: string; bytes: number } } = {};
  mkdirSync(carsDir, { recursive: true });
  for (const car of readdirSync(carsDir)) {
    const file = join(carsDir, car, 'model.glb');
    if (!existsSync(file)) continue;
    const bytes = readFileSync(file);
    manifest[car] = { hash: createHash('sha1').update(bytes).digest('hex').slice(0, 12), bytes: bytes.length };
  }
  writeFileSync(join(carsDir, 'manifest.json'), JSON.stringify(manifest, null, 1));
  return Object.keys(manifest).length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.error(`manifest: ${writeManifest()} car model(s)`);
}
