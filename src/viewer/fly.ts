// First-person "fly" navigation: drag to look, WASD/arrows to move, Q/E (or C/Space) down/up,
// Shift for speed, wheel to dolly. Like Sketchfab's first-person mode, but free-flying, since a
// car viewer has no floor to walk on.
import * as THREE from 'three';

const MOVE_KEYS: { [code: string]: [number, number, number] } = {
  KeyW: [0, 0, -1], ArrowUp: [0, 0, -1],
  KeyS: [0, 0, 1], ArrowDown: [0, 0, 1],
  KeyA: [-1, 0, 0], ArrowLeft: [-1, 0, 0],
  KeyD: [1, 0, 0], ArrowRight: [1, 0, 0],
  KeyE: [0, 1, 0], Space: [0, 1, 0],
  KeyQ: [0, -1, 0], KeyC: [0, -1, 0],
};

export class FlyControls {
  enabled = false;
  /** Metres per second at normal speed; the viewer scales it to the car. */
  speed = 2;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly keys = new Set<string>();
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private fast = false;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private dolly = 0;
  private looked = false;

  constructor(camera: THREE.PerspectiveCamera, dom: HTMLElement) {
    this.camera = camera;
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.keys.clear());
    dom.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      dom.setPointerCapture(e.pointerId);
    });
    dom.addEventListener('pointermove', (e) => {
      if (!this.enabled || !this.dragging) return;
      this.euler.setFromQuaternion(this.camera.quaternion);
      this.euler.y -= (e.clientX - this.lastX) * 0.0028;
      this.euler.x -= (e.clientY - this.lastY) * 0.0028;
      this.euler.x = THREE.MathUtils.clamp(this.euler.x, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
      this.camera.quaternion.setFromEuler(this.euler);
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.looked = true;
    });
    const stop = () => { this.dragging = false; };
    dom.addEventListener('pointerup', stop);
    dom.addEventListener('pointercancel', stop);
    dom.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      this.dolly += -Math.sign(e.deltaY) * this.speed * 0.25;
    }, { passive: false });
  }

  enable(): void {
    this.enabled = true;
    this.keys.clear();
  }

  disable(): void {
    this.enabled = false;
    this.keys.clear();
    this.dragging = false;
  }

  /** Advance by dt seconds. Returns true if the camera moved. */
  update(dt: number): boolean {
    if (!this.enabled) return false;
    const dir = new THREE.Vector3();
    for (const k of this.keys) {
      const v = MOVE_KEYS[k];
      if (v) dir.add(new THREE.Vector3(...v));
    }
    let moved = this.looked;
    this.looked = false;
    if (dir.lengthSq() > 0) {
      dir.normalize().multiplyScalar(this.speed * (this.fast ? 3 : 1) * dt);
      // Horizontal moves follow the view direction; vertical moves stay world-up.
      const up = dir.y;
      dir.y = 0;
      dir.applyQuaternion(this.camera.quaternion);
      dir.y += up;
      this.camera.position.add(dir);
      moved = true;
    }
    if (this.dolly !== 0) {
      this.camera.translateZ(-this.dolly);
      this.dolly = 0;
      moved = true;
    }
    return moved;
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    if (!this.enabled) return;
    if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select')) return;
    this.fast = e.shiftKey;
    if (!(e.code in MOVE_KEYS)) return;
    e.preventDefault();
    if (down) this.keys.add(e.code);
    else this.keys.delete(e.code);
  }
}
