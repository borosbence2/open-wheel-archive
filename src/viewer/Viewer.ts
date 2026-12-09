// Studio viewer: one car at a time on a contact-shadowed floor, lit by a PMREM'd room environment.
// Viewer options (navigation, lighting, background, effects, inspect) mirror the useful parts of
// Sketchfab's viewer settings.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { ContactShadow } from './contactShadow.ts';
import { fitCar } from './fit.ts';
import { FlyControls } from './fly.ts';
import { Effects, type EffectSettings } from './effects.ts';
import type { ModelFit } from '../data/types.ts';

export interface LoadStats {
  triangles: number;
  meshes: number;
  materials: number;
  textures: number;
  sizeM: THREE.Vector3;
}

export type NavMode = 'orbit' | 'fly';
export type Lighting = 'studio' | 'soft' | 'dramatic';
export type Backdrop = 'studio' | 'dark' | 'light';
export type Inspect = 'textured' | 'clay' | 'wireframe';

const LIGHTING: { [k in Lighting]: { env: number; key: number; keyPos: [number, number, number] } } = {
  studio: { env: 0.9, key: 1.2, keyPos: [3, 6, 4] },
  soft: { env: 1.35, key: 0.25, keyPos: [0, 8, 2] },
  dramatic: { env: 0.3, key: 3.2, keyPos: [-6, 3.5, 1.5] },
};

// Radial floor-pool gradients drawn into the background (screen space), centre colour first.
const BACKDROPS: { [k in Backdrop]: [string, string, string] } = {
  studio: ['#6b737e', '#3a4049', '#181b20'],
  dark: ['#2b3038', '#14171b', '#08090b'],
  light: ['#f4f5f7', '#d9dce1', '#aeb3ba'],
};

function backdropTexture(stops: [string, string, string]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 640;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(512, 384, 0, 512, 384, 620);
  grad.addColorStop(0, stops[0]);
  grad.addColorStop(0.45, stops[1]);
  grad.addColorStop(1, stops[2]);
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Viewer {
  readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(32, 1, 0.05, 200);
  private readonly controls: OrbitControls;
  private readonly fly: FlyControls;
  private readonly effects: Effects;
  private readonly loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private readonly shadow = new ContactShadow();
  private readonly key = new THREE.DirectionalLight(0xffffff, 1.2);
  private readonly raycaster = new THREE.Raycaster();
  private readonly clay = new THREE.MeshStandardMaterial({ color: 0xb9bdc3, roughness: 0.72, metalness: 0 });
  private readonly wire = new THREE.MeshBasicMaterial({ color: 0x9fb4cc, wireframe: true });
  private readonly backdrops = new Map<Backdrop, THREE.CanvasTexture>();
  private car: THREE.Object3D | null = null;
  private loadToken = 0;
  private needsRender = true;
  private lengthM = 4.5;
  private lastTime = performance.now();
  private nav: NavMode = 'orbit';
  private inspect: Inspect = 'textured';
  private autoFocus = true;
  private readonly lastSize = new THREE.Vector3();
  private readonly host: HTMLElement;
  /** Called when the viewer leaves first-person mode by itself (Esc). */
  onNavChange: ((mode: NavMode) => void) | null = null;

  constructor(host: HTMLElement) {
    this.host = host;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'viewer-canvas';
    this.canvas.tabIndex = 0; // focusable, so keyboard navigation works after a click
    host.appendChild(this.canvas);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.add(this.key);
    this.scene.add(this.shadow.group);
    this.setLighting('studio');
    this.setBackdrop('studio');

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = THREE.MathUtils.degToRad(86);
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.6;
    this.controls.addEventListener('start', () => { this.controls.autoRotate = false; });
    this.controls.addEventListener('change', () => { this.needsRender = true; });

    this.fly = new FlyControls(this.camera, this.canvas);
    this.effects = new Effects(this.renderer, this.scene, this.camera);
    this.bindFocusClick();
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.nav === 'fly') { this.setNavMode('orbit'); this.onNavChange?.('orbit'); }
    });

    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
    this.renderer.setAnimationLoop(() => this.tick());
  }

  get autoRotate(): boolean { return this.controls.autoRotate; }
  set autoRotate(v: boolean) { this.controls.autoRotate = v; this.needsRender = true; }
  get navMode(): NavMode { return this.nav; }

  // --- options ---------------------------------------------------------------------------------

  setNavMode(mode: NavMode): void {
    if (mode === this.nav) return;
    this.nav = mode;
    if (mode === 'fly') {
      this.controls.enabled = false;
      this.controls.autoRotate = false;
      this.fly.speed = Math.max(1, this.lengthM * 0.6);
      this.fly.enable();
      this.canvas.focus();
    } else {
      this.fly.disable();
      // Orbit around whatever is in front of the camera, at the distance of the car's centre.
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      const d = Math.max(this.lengthM * 0.5, this.camera.position.distanceTo(new THREE.Vector3(0, this.lastSize.y * 0.4, 0)));
      this.controls.target.copy(this.camera.position).addScaledVector(fwd, d);
      this.controls.enabled = true;
      this.controls.update();
    }
    this.needsRender = true;
  }

  setLighting(preset: Lighting): void {
    const l = LIGHTING[preset];
    this.scene.environmentIntensity = l.env;
    this.key.intensity = l.key;
    this.key.position.set(...l.keyPos);
    this.needsRender = true;
  }

  setBackdrop(preset: Backdrop): void {
    if (!this.backdrops.has(preset)) this.backdrops.set(preset, backdropTexture(BACKDROPS[preset]));
    this.scene.background = this.backdrops.get(preset)!;
    this.needsRender = true;
  }

  setExposure(v: number): void {
    this.renderer.toneMappingExposure = v;
    this.needsRender = true;
  }

  setEffects(s: EffectSettings): void {
    if (s.dof && !this.effects.settings.dof) this.autoFocus = true;
    this.effects.apply(s);
    this.needsRender = true;
  }

  setInspect(mode: Inspect): void {
    this.inspect = mode;
    if (this.car) this.applyInspect(this.car);
    this.needsRender = true;
  }

  /** PNG of the current view. */
  screenshot(): Promise<Blob | null> {
    this.draw(); // read back in the same task, before the browser clears the drawing buffer
    return new Promise((resolve) => this.canvas.toBlob(resolve, 'image/png'));
  }

  // --- loading ---------------------------------------------------------------------------------

  /** Load a GLB, replacing the current car. Resolves with mesh stats; rejects on failure. */
  async load(url: string, lengthM: number, fit: ModelFit | undefined, onProgress?: (f: number) => void): Promise<LoadStats> {
    const token = ++this.loadToken;
    const gltf = await this.loader.loadAsync(url, (e) => { if (e.total) onProgress?.(e.loaded / e.total); });
    if (token !== this.loadToken) { disposeTree(gltf.scene); throw new Error('superseded'); }

    this.clear();
    const { holder, size } = fitCar(gltf.scene, lengthM, fit);
    this.prepareMaterials(holder);
    this.car = holder;
    this.scene.add(holder);
    this.lengthM = lengthM;

    // Shadow footprint a bit larger than the car; capture height just above the roll hoop.
    // Captured with the real materials, so it is unaffected by clay/wireframe.
    this.shadow.setSize(size.x * 1.6 + 0.6, size.z * 1.25 + 0.6, size.y * 0.9 + 0.1);
    this.shadow.render(this.renderer, this.scene);
    this.applyInspect(holder);
    if (this.nav === 'fly') { this.setNavMode('orbit'); this.onNavChange?.('orbit'); }
    this.frame(size);
    this.autoFocus = true;
    this.needsRender = true;
    return { ...countStats(holder), sizeM: size };
  }

  clear(): void {
    if (!this.car) return;
    this.scene.remove(this.car);
    restoreMaterials(this.car);
    disposeTree(this.car);
    this.car = null;
    this.needsRender = true;
  }

  /** Cancel any in-flight load and empty the stage (used when switching to an embed). */
  reset(): void {
    this.loadToken++;
    this.clear();
  }

  resetView(): void {
    if (!this.car) return;
    if (this.nav === 'fly') { this.setNavMode('orbit'); this.onNavChange?.('orbit'); }
    this.frame(this.lastSize);
    this.autoFocus = true;
  }

  // --- internals -------------------------------------------------------------------------------

  private frame(size: THREE.Vector3): void {
    this.lastSize.copy(size);
    const L = Math.max(size.z, this.lengthM * 0.8);
    this.controls.target.set(0, size.y * 0.4, 0);
    // Fit the bounding sphere into the narrower of the two FOVs, from a front three-quarter view.
    const radius = size.length() / 2;
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * this.camera.aspect);
    const dist = (radius / Math.sin(Math.min(vFov, hFov) / 2)) * 0.92;
    const dir = new THREE.Vector3(-0.95, 0.38, 1.05).normalize();
    this.camera.position.copy(this.controls.target).addScaledVector(dir, dist);
    this.controls.minDistance = L * 0.45;
    this.controls.maxDistance = dist * 2.5;
    this.camera.near = L * 0.01;
    this.camera.far = L * 30;
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  /** A click (not a drag) on the car sets the depth-of-field focus there, as on Sketchfab. */
  private bindFocusClick(): void {
    let downX = 0, downY = 0;
    this.canvas.addEventListener('pointerdown', (e) => { downX = e.clientX; downY = e.clientY; });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!this.car || !this.effects.settings.dof) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 4) return;
      const r = this.canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.raycaster.setFromCamera(ndc, this.camera);
      const hit = this.raycaster.intersectObject(this.car, true)[0];
      if (!hit) return;
      this.autoFocus = false;
      this.effects.setFocus(hit.distance);
      this.needsRender = true;
    });
  }

  private applyInspect(root: THREE.Object3D): void {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (!mesh.userData.original) mesh.userData.original = mesh.material;
      mesh.material = this.inspect === 'clay' ? this.clay : this.inspect === 'wireframe' ? this.wire : mesh.userData.original;
    });
  }

  private prepareMaterials(root: THREE.Object3D): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const m of asArray(mesh.material)) {
        for (const tex of texturesOf(m)) tex.anisotropy = Math.min(8, maxAniso);
      }
    });
  }

  private resize(): void {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.effects.setSize(w, h, this.renderer.getPixelRatio());
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.needsRender = true;
  }

  private draw(): void {
    if (this.effects.active) this.effects.render();
    else this.renderer.render(this.scene, this.camera);
  }

  private tick(): void {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    // OrbitControls.update() is true while damping or auto-rotating.
    const moving = this.nav === 'fly' ? this.fly.update(dt) : this.controls.update();
    if (this.autoFocus && this.effects.settings.dof && (moving || this.needsRender)) {
      const target = this.nav === 'orbit' ? this.controls.target : new THREE.Vector3(0, this.lastSize.y * 0.4, 0);
      this.effects.setFocus(this.camera.position.distanceTo(target));
    }
    if (!moving && !this.needsRender) return;
    this.needsRender = false;
    this.draw();
  }
}

const asArray = <T>(x: T | T[]): T[] => (Array.isArray(x) ? x : [x]);

function texturesOf(m: THREE.Material): THREE.Texture[] {
  const out: THREE.Texture[] = [];
  for (const v of Object.values(m)) if (v && (v as THREE.Texture).isTexture) out.push(v as THREE.Texture);
  return out;
}

/** Put the model's own materials back (before disposal: the shared clay/wire ones must survive). */
function restoreMaterials(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && mesh.userData.original) mesh.material = mesh.userData.original;
  });
}

function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    for (const m of asArray(mesh.material)) {
      for (const t of texturesOf(m)) t.dispose();
      m.dispose();
    }
  });
}

function countStats(root: THREE.Object3D): Omit<LoadStats, 'sizeM'> {
  let triangles = 0, meshes = 0;
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshes++;
    const g = mesh.geometry;
    triangles += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    for (const m of asArray(mesh.material)) { mats.add(m); texturesOf(m).forEach((t) => texs.add(t)); }
  });
  return { triangles, meshes, materials: mats.size, textures: texs.size };
}
