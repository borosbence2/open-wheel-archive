// Contact shadow: render the car's depth from below into a texture, blur it, and show it on a
// ground plane. Same technique as three's webgl_shadow_contact example. The car is static (the
// camera orbits), so this runs once per load, not per frame.
import * as THREE from 'three';
import { HorizontalBlurShader } from 'three/examples/jsm/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/examples/jsm/shaders/VerticalBlurShader.js';

export class ContactShadow {
  readonly group = new THREE.Group();
  private readonly rt: THREE.WebGLRenderTarget;
  private readonly rtBlur: THREE.WebGLRenderTarget;
  private readonly camera: THREE.OrthographicCamera;
  private readonly plane: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly blurPlane: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly depthMat: THREE.MeshDepthMaterial;
  private readonly hBlur = new THREE.ShaderMaterial(HorizontalBlurShader);
  private readonly vBlur = new THREE.ShaderMaterial(VerticalBlurShader);
  private readonly darkness = { value: 2.2 };

  constructor(resolution = 1024) {
    const opts = { generateMipmaps: false } as const;
    this.rt = new THREE.WebGLRenderTarget(resolution, resolution, opts);
    this.rtBlur = new THREE.WebGLRenderTarget(resolution, resolution, opts);

    const geo = new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2);
    this.plane = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      map: this.rt.texture, transparent: true, depthWrite: false, opacity: 1,
    }));
    this.plane.renderOrder = 1;
    this.group.add(this.plane);

    this.blurPlane = new THREE.Mesh(geo, this.hBlur);
    this.blurPlane.visible = false;
    this.group.add(this.blurPlane);

    this.camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1);
    this.camera.rotation.x = Math.PI / 2; // look up from the ground
    this.group.add(this.camera);

    this.depthMat = new THREE.MeshDepthMaterial();
    this.depthMat.onBeforeCompile = (shader) => {
      shader.uniforms.darkness = this.darkness;
      shader.fragmentShader = 'uniform float darkness;\n' + shader.fragmentShader.replace(
        'gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );',
        'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * darkness );',
      );
    };
    this.depthMat.depthTest = false;
    this.depthMat.depthWrite = false;
    this.hBlur.depthTest = false;
    this.vBlur.depthTest = false;
  }

  /** Size the shadow footprint to the car (metres) and capture height. */
  setSize(width: number, depth: number, height: number): void {
    // y = -1 flips the face (rotateX(+90°) leaves it facing down), as in three's example.
    this.plane.scale.set(width, -1, depth);
    this.blurPlane.scale.set(width, 1, depth);
    this.camera.left = -width / 2; this.camera.right = width / 2;
    this.camera.top = depth / 2; this.camera.bottom = -depth / 2;
    this.camera.far = height;
    this.camera.updateProjectionMatrix();
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, blur = 2.2): void {
    const bg = scene.background;
    const env = scene.environment;
    scene.background = null;
    this.plane.visible = false;
    scene.overrideMaterial = this.depthMat;
    const clearAlpha = renderer.getClearAlpha();
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(scene, this.camera);
    scene.overrideMaterial = null;
    this.blur(renderer, blur);
    this.blur(renderer, blur * 0.4);
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(clearAlpha);
    scene.background = bg;
    scene.environment = env;
    this.plane.visible = true;
  }

  private blur(renderer: THREE.WebGLRenderer, amount: number): void {
    this.blurPlane.visible = true;
    this.blurPlane.material = this.hBlur;
    this.hBlur.uniforms.tDiffuse.value = this.rt.texture;
    this.hBlur.uniforms.h.value = amount / 256;
    renderer.setRenderTarget(this.rtBlur);
    renderer.render(this.blurPlane, this.camera);
    this.blurPlane.material = this.vBlur;
    this.vBlur.uniforms.tDiffuse.value = this.rtBlur.texture;
    this.vBlur.uniforms.v.value = amount / 256;
    renderer.setRenderTarget(this.rt);
    renderer.render(this.blurPlane, this.camera);
    this.blurPlane.visible = false;
  }
}
