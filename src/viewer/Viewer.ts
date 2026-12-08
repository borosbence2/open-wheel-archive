// Studio viewer: one car at a time on a contact-shadowed floor, lit by a PMREM'd room environment.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { ContactShadow } from './contactShadow.ts';
import { fitCar } from './fit.ts';
import type { ModelFit } from '../data/types.ts';

export interface LoadStats {
  triangles: number;
  meshes: number;
  materials: number;
  textures: number;
  sizeM: THREE.Vector3;
}

export class Viewer {
  readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(32, 1, 0.05, 200);
  private readonly controls: OrbitControls;
  private readonly loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private readonly shadow = new ContactShadow();
  private car: THREE.Object3D | null = null;
  private loadToken = 0;
  private needsRender = true;
  private lengthM = 4.5;
  private readonly lastSize = new THREE.Vector3();

  private readonly host: HTMLElement;

  constructor(host: HTMLElement) {
    this.host = host;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.setClearColor(0x000000, 0);
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'viewer-canvas';
    host.appendChild(this.canvas);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.9;
    pmrem.dispose();
    // A soft key from above-front adds a readable highlight line along the bodywork.
    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.set(3, 6, 4);
    this.scene.add(key);
    this.scene.add(this.shadow.group);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = THREE.MathUtils.degToRad(86);
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.6;
    this.controls.addEventListener('start', () => { this.controls.autoRotate = false; });
    this.controls.addEventListener('change', () => { this.needsRender = true; });

    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
    this.renderer.setAnimationLoop(() => this.tick());
  }

  get autoRotate(): boolean { return this.controls.autoRotate; }
  set autoRotate(v: boolean) { this.controls.autoRotate = v; this.needsRender = true; }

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
    this.shadow.setSize(size.x * 1.6 + 0.6, size.z * 1.25 + 0.6, size.y * 0.9 + 0.1);
    this.shadow.render(this.renderer, this.scene);
    this.frame(size);
    this.needsRender = true;
    return { ...countStats(holder), sizeM: size };
  }

  clear(): void {
    if (!this.car) return;
    this.scene.remove(this.car);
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
    if (this.car) this.frame(this.lastSize);
  }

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
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.needsRender = true;
  }

  private tick(): void {
    const moving = this.controls.update(); // true while damping or auto-rotating
    if (!moving && !this.needsRender) return;
    this.needsRender = false;
    this.renderer.render(this.scene, this.camera);
  }
}

const asArray = <T>(x: T | T[]): T[] => (Array.isArray(x) ? x : [x]);

function texturesOf(m: THREE.Material): THREE.Texture[] {
  const out: THREE.Texture[] = [];
  for (const v of Object.values(m)) if (v && (v as THREE.Texture).isTexture) out.push(v as THREE.Texture);
  return out;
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
