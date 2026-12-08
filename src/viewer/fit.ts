// Normalise an arbitrary downloaded car model to the viewer's convention: metres, +Y up, nose
// towards +Z, wheels on y = 0, centred on the origin. Third-party models arrive in any scale and
// orientation, so this is heuristic; ModelFit overrides in models.json fix what it gets wrong.
import * as THREE from 'three';
import type { ModelFit } from '../data/types.ts';

export interface FitResult {
  holder: THREE.Group;
  size: THREE.Vector3;
}

const DEG = Math.PI / 180;

function box(o: THREE.Object3D): THREE.Box3 {
  o.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(o, true);
}

/** Centroid z of the highest 3% of vertices (world space). */
function topCentroidZ(root: THREE.Object3D, yCut: number): number | null {
  const v = new THREE.Vector3();
  let sum = 0, n = 0;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.getAttribute('position');
    if (!pos) return;
    const step = Math.max(1, Math.floor(pos.count / 20000)); // sample big meshes
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (v.y >= yCut) { sum += v.z; n++; }
    }
  });
  return n ? sum / n : null;
}

export function fitCar(model: THREE.Object3D, targetLengthM: number, fit: ModelFit = {}): FitResult {
  const manual = new THREE.Group();
  manual.add(model);
  if (fit.rotateDeg) manual.rotation.set(fit.rotateDeg[0] * DEG, fit.rotateDeg[1] * DEG, fit.rotateDeg[2] * DEG);

  // Separate groups so each correction rotates about world axes, not the previous Euler frame.
  const up = new THREE.Group();
  up.add(manual);
  let size = box(up).getSize(new THREE.Vector3());
  // Lying on its back or nose: an F1 car is never taller than it is long.
  if (!fit.rotateDeg && size.y > Math.max(size.x, size.z)) up.rotation.x = -Math.PI / 2;

  const yaw = new THREE.Group();
  yaw.add(up);
  size = box(yaw).getSize(new THREE.Vector3());
  if (size.x > size.z) yaw.rotation.y = Math.PI / 2; // length along Z

  // Nose towards +Z. The highest points (rear wing, airbox, headrest) sit behind the middle on
  // every era of car, so if they're in front of the centre, turn the car round.
  const turnGroup = new THREE.Group();
  turnGroup.add(yaw);
  let b = box(turnGroup);
  const centerZ = (b.min.z + b.max.z) / 2;
  const topZ = topCentroidZ(turnGroup, b.max.y - (b.max.y - b.min.y) * 0.03);
  let turn = topZ != null && topZ > centerZ;
  if (fit.flip) turn = !turn;
  if (turn) turnGroup.rotation.y = Math.PI;

  const holder = new THREE.Group();
  holder.add(turnGroup);
  b = box(holder);
  size = b.getSize(new THREE.Vector3());
  const s = targetLengthM / size.z;
  holder.scale.setScalar(s);
  b = box(holder);
  const c = b.getCenter(new THREE.Vector3());
  holder.position.set(-c.x, -b.min.y, -c.z);
  return { holder, size: box(holder).getSize(new THREE.Vector3()) };
}

/**
 * Target length for scaling. Prefers the infobox length, then the wheelbase times a typical
 * overhang ratio, then an era default. Approximate: only used for framing until the GLB contract
 * (MILESTONES M2) checks real dimensions.
 */
export function targetLength(year: number, lengthMm: number | null, wheelbaseMm: number | null, override?: number): number {
  if (override) return override;
  if (lengthMm) return lengthMm / 1000;
  if (wheelbaseMm) return (wheelbaseMm * 1.62) / 1000;
  if (year < 1958) return 4.1;
  if (year < 1966) return 3.7;
  if (year < 1977) return 4.1;
  if (year < 1989) return 4.3;
  if (year < 2009) return 4.5;
  if (year < 2017) return 5.0;
  if (year < 2026) return 5.6;
  return 5.5;
}
