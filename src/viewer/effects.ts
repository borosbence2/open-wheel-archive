// Optional post-processing, in the spirit of Sketchfab's viewer settings: ambient occlusion
// (GTAO), depth of field (bokeh, click-to-focus), bloom and vignette. With everything off the
// viewer renders straight to the canvas and none of this costs anything.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { VignetteShader } from 'three/examples/jsm/shaders/VignetteShader.js';

export interface EffectSettings {
  ao: boolean;
  dof: boolean;
  /** 0..1 slider, mapped to the bokeh aperture. */
  aperture: number;
  bloom: boolean;
  vignette: boolean;
}

export const DEFAULT_EFFECTS: EffectSettings = { ao: false, dof: false, aperture: 0.35, bloom: false, vignette: false };

export class Effects {
  settings: EffectSettings = { ...DEFAULT_EFFECTS };
  private readonly composer: EffectComposer;
  private readonly gtao: GTAOPass;
  private readonly bokeh: BokehPass;
  private readonly bloom: UnrealBloomPass;
  private readonly vignette: ShaderPass;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    // Multisampled target so edges stay smooth with effects on.
    const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, target);
    this.composer.addPass(new RenderPass(scene, camera));
    this.gtao = new GTAOPass(scene, camera, size.x, size.y);
    this.gtao.blendIntensity = 1;
    this.composer.addPass(this.gtao);
    this.bokeh = new BokehPass(scene, camera, { focus: 5, aperture: 0.002, maxblur: 0.012 });
    this.composer.addPass(this.bokeh);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.18, 0.4, 0.92);
    this.composer.addPass(this.bloom);
    this.vignette = new ShaderPass(VignetteShader);
    this.vignette.uniforms.offset.value = 1.0;
    this.vignette.uniforms.darkness.value = 0.85;
    this.composer.addPass(this.vignette);
    this.composer.addPass(new OutputPass());
    this.apply(this.settings);
  }

  get active(): boolean {
    const s = this.settings;
    return s.ao || s.dof || s.bloom || s.vignette;
  }

  apply(s: EffectSettings): void {
    this.settings = { ...s };
    this.gtao.enabled = s.ao;
    this.bokeh.enabled = s.dof;
    this.bloom.enabled = s.bloom;
    this.vignette.enabled = s.vignette;
    // Slider 0..1 -> aperture 0.0002..0.006 (quadratic: fine control at the shallow end).
    (this.bokeh.uniforms as any).aperture.value = 0.0002 + s.aperture * s.aperture * 0.0058;
  }

  /** Focus distance in metres from the camera. */
  setFocus(distance: number): void {
    (this.bokeh.uniforms as any).focus.value = distance;
  }

  setSize(width: number, height: number, pixelRatio: number): void {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
  }

  render(): void {
    this.composer.render();
  }
}
