// Optimises downloaded models for the web: raw/<car>/<uid>/model.glb -> public/cars/<car>/model.glb.
// Usage: node tools/build-assets.ts [car-id ...]
//
// v1 pipeline: dedup, prune, weld, flatten+join (fewer draw calls), simplify to the triangle
// budget, WebP textures capped at 2048 px, meshopt geometry compression. KTX2 comes later
// (needs KTX-Software, MILESTONES M2).
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO, type Document, type Node, type Transform, type vec3 } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, getBounds, join as joinMeshes, meshopt, metalRough, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { writeManifest } from './manifest.ts';

const TRIANGLE_BUDGET = 400_000;
const TEXTURE_MAX = 2048;

// Names left behind by game rips (seen: a CSR2 Lamborghini material inside a Tyrrell P34).
const GAME_NAME_RE = /csr2|assetto|forza|gran\s?turismo|\bgt7\b|rfactor|codemasters|iracing|need\s?for\s?speed|\bnfs\b|project\s?cars|automobilista|real\s?racing|asphalt\s?\d/i;

/** Names of materials, meshes, nodes and textures that reference a game. */
function gameNames(doc: Document): string[] {
  const root = doc.getRoot();
  const names = [...root.listMaterials(), ...root.listMeshes(), ...root.listNodes(), ...root.listTextures()]
    .flatMap((p) => [p.getName(), 'getURI' in p ? (p as { getURI(): string }).getURI() : '']);
  return [...new Set(names.filter((n) => n && GAME_NAME_RE.test(n)))];
}

interface MeshBox { node: Node; min: vec3; max: vec3 }

function meshBoxes(doc: Document): MeshBox[] {
  const out: MeshBox[] = [];
  for (const scene of doc.getRoot().listScenes()) {
    scene.traverse((node) => { if (node.getMesh()) out.push({ node, ...getBounds(node) }); });
  }
  return out;
}

/**
 * Remove display plinths and ground planes (seen: a 5.9 m turntable disc under the MP4/4). A
 * plinth is flat, sits at the bottom, and covers the footprint of everything else. The car's own
 * floor is never wider than its wheels, so it never qualifies.
 */
function dropGround(report: string[]): Transform {
  return (doc: Document) => {
    const boxes = meshBoxes(doc);
    const minY = Math.min(...boxes.map((b) => b.min[1]));
    const maxY = Math.max(...boxes.map((b) => b.max[1]));
    const flat = boxes.filter((b) => {
      const sy = b.max[1] - b.min[1];
      const sxz = Math.max(b.max[0] - b.min[0], b.max[2] - b.min[2]);
      return sy < sxz * 0.03 && b.min[1] - minY < (maxY - minY) * 0.05;
    });
    const rest = boxes.filter((b) => !flat.includes(b));
    if (!rest.length) return;
    const lo = [0, 2].map((i) => Math.min(...rest.map((b) => b.min[i])));
    const hi = [0, 2].map((i) => Math.max(...rest.map((b) => b.max[i])));
    for (const b of flat) {
      const covers = [0, 2].every((i, k) => {
        const tol = (hi[k] - lo[k]) * 0.02;
        return b.min[i] <= lo[k] + tol && b.max[i] >= hi[k] - tol;
      });
      if (covers) { report.push(b.node.getName() || '(unnamed)'); b.node.dispose(); }
    }
  };
}

/**
 * Remove stray meshes outside the car: tiny leftovers from whatever scene the model was cut from.
 * The car's core is the union of meshes with a diagonal of at least 5% of the largest one;
 * meshes entirely outside that box (grown by 10%) are dropped.
 */
function dropStrays(report: string[]): Transform {
  return (doc: Document) => {
    const meshNodes: Array<{ node: Node; min: vec3; max: vec3; diag: number }> = [];
    for (const scene of doc.getRoot().listScenes()) {
      scene.traverse((node) => {
        if (!node.getMesh()) return;
        const { min, max } = getBounds(node);
        meshNodes.push({ node, min, max, diag: Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) });
      });
    }
    const biggest = Math.max(...meshNodes.map((m) => m.diag));
    const core = meshNodes.filter((m) => m.diag >= biggest * 0.05);
    const lo = [0, 1, 2].map((i) => Math.min(...core.map((m) => m.min[i])));
    const hi = [0, 1, 2].map((i) => Math.max(...core.map((m) => m.max[i])));
    const pad = [0, 1, 2].map((i) => (hi[i] - lo[i]) * 0.1);
    for (const m of meshNodes) {
      const outside = [0, 1, 2].some((i) => m.max[i] < lo[i] - pad[i] || m.min[i] > hi[i] + pad[i]);
      if (outside) { report.push(m.node.getName() || '(unnamed)'); m.node.dispose(); }
    }
  };
}

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

function triangles(doc: Document): number {
  let n = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      if (prim.getMode() !== 4) continue; // TRIANGLES only
      const idx = prim.getIndices();
      n += (idx ? idx.getCount() : prim.getAttribute('POSITION')!.getCount()) / 3;
    }
  }
  return Math.round(n);
}

const mb = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`;
const only = process.argv.slice(2);
const cars = existsSync('raw') ? readdirSync('raw').filter((d) => d !== 'thumbs' && (!only.length || only.includes(d))) : [];

for (const car of cars) {
  for (const uid of readdirSync(join('raw', car))) {
    const src = join('raw', car, uid, 'model.glb');
    if (!existsSync(src)) continue;
    const dstDir = join('public', 'cars', car);
    const dst = join(dstDir, 'model.glb');
    mkdirSync(dstDir, { recursive: true });

    const doc = await io.read(src);
    const suspicious = gameNames(doc);
    const strays: string[] = [];
    const ground: string[] = [];
    // three.js dropped KHR_materials_pbrSpecularGlossiness: convert, or those cars render white.
    await doc.transform(metalRough(), dropGround(ground), dropStrays(strays), prune());
    // Proportions check: sorted extents L >= W >= H. Real F1 cars sit around L/W 2.2-2.9 and
    // H/L 0.17-0.3; anything far outside is usually a scene, a plinth or a broken export.
    const { min, max } = getBounds(doc.getRoot().listScenes()[0]);
    const [L, Wd, Ht] = [0, 1, 2].map((i) => max[i] - min[i]).sort((a, b) => b - a);
    const odd = L / Wd < 1.6 || L / Wd > 3.8 || Ht / L > 0.42;
    const before = triangles(doc);
    const ratio = Math.min(1, TRIANGLE_BUDGET / Math.max(1, before));
    await doc.transform(
      dedup(),
      prune(),
      weld(),
      flatten(),
      joinMeshes(),
      ...(ratio < 1 ? [simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.0005 })] : []),
      textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [TEXTURE_MAX, TEXTURE_MAX] }),
      prune(),
      meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
    );
    await io.write(dst, doc);
    console.error(`${car}: ${before.toLocaleString('en')} -> ${triangles(doc).toLocaleString('en')} tris, ` +
      `${mb(statSync(src).size)} -> ${mb(statSync(dst).size)}` +
      (strays.length ? `; dropped ${strays.length} stray mesh(es)` : '') +
      (ground.length ? `; dropped plinth/ground: ${ground.join(', ')}` : ''));
    if (suspicious.length) console.error(`  PROVENANCE: game-like names: ${suspicious.slice(0, 5).join(', ')}`);
    if (odd) console.error(`  CHECK: odd proportions L/W=${(L / Wd).toFixed(2)} H/L=${(Ht / L).toFixed(2)}`);
  }
}

// The app loads model.glb?v=<hash>, so a rebuild is never served stale.
console.error(`manifest: ${writeManifest()} car model(s)`);
