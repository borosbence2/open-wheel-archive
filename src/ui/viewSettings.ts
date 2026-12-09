// "View" panel: navigation, lighting, backdrop, effects, inspect mode, screenshot, fullscreen.
// Settings persist in localStorage.
import type { Viewer, NavMode, Lighting, Backdrop, Inspect } from '../viewer/Viewer.ts';
import { DEFAULT_EFFECTS, type EffectSettings } from '../viewer/effects.ts';
import { h } from './dom.ts';

interface Settings {
  lighting: Lighting;
  backdrop: Backdrop;
  exposure: number;
  inspect: Inspect;
  effects: EffectSettings;
}

const KEY = 'owa.view.v1';
const DEFAULTS: Settings = { lighting: 'studio', backdrop: 'studio', exposure: 1, inspect: 'textured', effects: { ...DEFAULT_EFFECTS } };

function load(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { ...DEFAULTS, ...s, effects: { ...DEFAULTS.effects, ...(s.effects ?? {}) } };
  } catch {
    return { ...DEFAULTS };
  }
}

function segmented<T extends string>(name: string, options: Array<[T, string]>, value: T, onChange: (v: T) => void): HTMLElement {
  const wrap = h('div.seg', { role: 'radiogroup', 'aria-label': name });
  for (const [v, label] of options) {
    const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(v === value), 'data-v': v }, label);
    b.addEventListener('click', () => {
      for (const x of wrap.querySelectorAll('button')) x.setAttribute('aria-checked', String(x === b));
      onChange(v);
    });
    wrap.append(b);
  }
  return wrap;
}

export class ViewSettings {
  readonly button: HTMLButtonElement;
  readonly panel: HTMLElement;
  private settings = load();
  private readonly viewer: Viewer;
  private readonly navSeg: HTMLElement;
  private readonly flyHelp: HTMLElement;

  constructor(viewer: Viewer, stage: HTMLElement, getName: () => string) {
    this.viewer = viewer;
    const s = this.settings;
    this.button = h('button.ghost.glb-only', { type: 'button', 'aria-expanded': 'false', title: 'Viewer options' }, 'View');
    this.navSeg = segmented<NavMode>('Navigation', [['orbit', 'Orbit'], ['fly', 'First person']], 'orbit', (v) => this.setNav(v));
    this.flyHelp = h('p.view-help', { hidden: true }, 'Drag to look · W A S D or arrows to move · Q / E down / up · Shift faster · wheel to dolly · Esc back to orbit');

    const effectToggle = (key: 'ao' | 'dof' | 'bloom' | 'vignette', label: string) => {
      const input = h('input', { type: 'checkbox', checked: s.effects[key] });
      input.addEventListener('change', () => {
        this.settings.effects[key] = input.checked;
        aperture.hidden = !this.settings.effects.dof;
        this.commit();
      });
      return h('label.check', null, input, ` ${label}`);
    };
    const apertureInput = h('input', { type: 'range', min: '0', max: '1', step: '0.01', value: String(s.effects.aperture), 'aria-label': 'Blur strength' });
    apertureInput.addEventListener('input', () => { this.settings.effects.aperture = Number(apertureInput.value); this.commit(); });
    const aperture = h('div.view-sub', { hidden: !s.effects.dof }, h('span', null, 'Blur'), apertureInput, h('small', null, 'Click the car to set focus'));

    const exposure = h('input', { type: 'range', min: '0.4', max: '2', step: '0.05', value: String(s.exposure), 'aria-label': 'Exposure' });
    exposure.addEventListener('input', () => { this.settings.exposure = Number(exposure.value); this.commit(); });

    const shot = h('button', { type: 'button' }, 'Screenshot');
    shot.addEventListener('click', async () => {
      const blob = await viewer.screenshot();
      if (!blob) return;
      const a = h('a', { href: URL.createObjectURL(blob), download: `${getName().replace(/[^\w-]+/g, '-').toLowerCase()}.png` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    const full = h('button', { type: 'button' }, 'Fullscreen');
    full.addEventListener('click', () => {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void stage.requestFullscreen?.();
    });

    this.panel = h('div.view-panel', { hidden: true, role: 'dialog', 'aria-label': 'Viewer options' },
      h('h3', null, 'Navigation'), this.navSeg, this.flyHelp,
      h('h3', null, 'Lighting'),
      segmented<Lighting>('Lighting', [['studio', 'Studio'], ['soft', 'Soft'], ['dramatic', 'Dramatic']], s.lighting, (v) => { this.settings.lighting = v; this.commit(); }),
      h('div.view-sub', null, h('span', null, 'Exposure'), exposure),
      h('h3', null, 'Background'),
      segmented<Backdrop>('Background', [['studio', 'Studio'], ['dark', 'Dark'], ['light', 'Light']], s.backdrop, (v) => { this.settings.backdrop = v; this.commit(); }),
      h('h3', null, 'Effects'),
      h('div.checks', null, effectToggle('dof', 'Depth of field'), aperture, effectToggle('ao', 'Ambient occlusion'), effectToggle('bloom', 'Bloom'), effectToggle('vignette', 'Vignette')),
      h('h3', null, 'Inspect'),
      segmented<Inspect>('Inspect', [['textured', 'Textured'], ['clay', 'Clay'], ['wireframe', 'Wireframe']], s.inspect, (v) => { this.settings.inspect = v; this.commit(); }),
      h('div.view-actions', null, shot, full),
    );

    this.button.addEventListener('click', () => this.toggle());
    document.addEventListener('pointerdown', (e) => {
      if (this.panel.hidden) return;
      const t = e.target as Node;
      if (!this.panel.contains(t) && !this.button.contains(t)) this.toggle(false);
    });
    viewer.onNavChange = (mode) => this.reflectNav(mode);
    this.commit();
  }

  toggle(open = this.panel.hidden): void {
    this.panel.hidden = !open;
    this.button.setAttribute('aria-expanded', String(open));
  }

  private setNav(mode: NavMode): void {
    this.viewer.setNavMode(mode);
    this.reflectNav(mode);
  }

  private reflectNav(mode: NavMode): void {
    for (const b of this.navSeg.querySelectorAll('button')) b.setAttribute('aria-checked', String(b.dataset.v === mode));
    this.flyHelp.hidden = mode !== 'fly';
    document.body.classList.toggle('flying', mode === 'fly');
  }

  private commit(): void {
    const s = this.settings;
    this.viewer.setLighting(s.lighting);
    this.viewer.setBackdrop(s.backdrop);
    this.viewer.setExposure(s.exposure);
    this.viewer.setEffects(s.effects);
    this.viewer.setInspect(s.inspect);
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: settings just don't persist */ }
  }
}
