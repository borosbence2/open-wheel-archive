// Writes a crude box-and-cylinder "car" GLB for viewer smoke tests. It is deliberately built
// along X with the nose towards -X and in centimetres, so auto-fit has to rotate, flip and scale.
// Usage: node tools/make-test-car.ts <out.glb>
import { Document, NodeIO, type Material } from '@gltf-transform/core';

const out = process.argv[2] ?? 'public/cars/_test/model.glb';
const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene();

function addMesh(name: string, positions: number[], indices: number[], material: Material, translation: [number, number, number]): void {
  const pos = doc.createAccessor().setType('VEC3').setArray(new Float32Array(positions)).setBuffer(buffer);
  const idx = doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(indices)).setBuffer(buffer);
  const prim = doc.createPrimitive().setAttribute('POSITION', pos).setIndices(idx).setMaterial(material);
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)).setTranslation(translation));
}

function box(sx: number, sy: number, sz: number): [number[], number[]] {
  const p: number[] = [];
  for (const x of [-sx / 2, sx / 2]) for (const y of [-sy / 2, sy / 2]) for (const z of [-sz / 2, sz / 2]) p.push(x, y, z);
  const f = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
  return [p, f.flatMap(([a, b, c, d]) => [a, b, c, a, c, d])];
}

function wheel(r: number, w: number, seg = 32): [number[], number[]] {
  const p: number[] = [], i: number[] = [];
  for (let s = 0; s < seg; s++) {
    const a = (s / seg) * Math.PI * 2;
    p.push(Math.cos(a) * r, Math.sin(a) * r, -w / 2, Math.cos(a) * r, Math.sin(a) * r, w / 2);
  }
  for (let s = 0; s < seg; s++) {
    const a = s * 2, b = ((s + 1) % seg) * 2;
    i.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const c0 = p.length / 3; p.push(0, 0, -w / 2); const c1 = c0 + 1; p.push(0, 0, w / 2);
  for (let s = 0; s < seg; s++) { const a = s * 2, b = ((s + 1) % seg) * 2; i.push(c0, b, a, c1, a + 1, b + 1); }
  return [p, i];
}

const red = doc.createMaterial('paint').setBaseColorFactor([0.8, 0.05, 0.04, 1]).setRoughnessFactor(0.25);
const rubber = doc.createMaterial('rubber').setBaseColorFactor([0.03, 0.03, 0.03, 1]).setRoughnessFactor(0.9);
const cm = 100; // centimetres
// Nose at -X, tail at +X.
addMesh('body', ...box(400 * cm / 100, 45, 70), red, [0, 35, 0]);
addMesh('nose', ...box(60, 25, 40), red, [-215, 25, 0]);
addMesh('rear_wing', ...box(30, 8, 90), red, [215, 95, 0]); // highest point, behind the middle
for (const [x, z] of [[-140, 60], [-140, -60], [130, 62], [130, -62]]) addMesh('wheel', ...wheel(33, 30), rubber, [x, 33, z]);
await new NodeIO().write(out, doc);
console.error(`wrote ${out}`);
