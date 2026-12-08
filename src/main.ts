import './styles.css';
import { CARS, carById, type Car } from './data/cars.ts';
import { Viewer } from './viewer/Viewer.ts';
import { targetLength } from './viewer/fit.ts';
import { Timeline } from './ui/timeline.ts';
import { renderPanel, modelCredit } from './ui/panel.ts';
import { h, clear } from './ui/dom.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

const stage = $('#stage');
const viewer = new Viewer($('#viewport'));
const embedHost = $('#embed');
const status = $('#stage-status');
const progress = $('#stage-progress');
const stats = $('#stage-stats');
const timeline = new Timeline($('#timeline'), CARS);
let current: Car | null = null;

function setStatus(text: string | null): void {
  status.textContent = text ?? '';
  status.hidden = !text;
}

function showEmbed(car: Car): void {
  stage.dataset.mode = 'embed';
  viewer.reset();
  clear(embedHost);
  const params = new URLSearchParams({ autostart: '1', preload: '1', ui_theme: 'dark', ui_infos: '0', ui_hint: '0', dnt: '1' });
  embedHost.append(h('iframe', {
    title: `${car.name}: 3D model on Sketchfab`,
    src: `https://sketchfab.com/models/${car.model!.uid}/embed?${params}`,
    allow: 'autoplay; fullscreen; xr-spatial-tracking',
    allowfullscreen: true,
  }));
  setStatus(null);
  stats.textContent = '3D view embedded from Sketchfab';
}

// Built models (tools/build-assets.ts) are local-only and gitignored, so a checkout may have none.
type Manifest = { [carId: string]: { hash: string; bytes: number } };
const manifest: Promise<Manifest> = fetch(`${import.meta.env.BASE_URL}cars/manifest.json`, { cache: 'no-store' })
  .then((r) => (r.ok && (r.headers.get('content-type') ?? '').includes('json') ? r.json() : {}))
  .catch(() => ({}));

void manifest.then((m) => {
  for (const c of CARS) if (c.model?.kind === 'glb' && !m[c.id]) timeline.setKind(c.id, 'sketchfab');
});

async function showGlb(car: Car): Promise<void> {
  stage.dataset.mode = 'glb';
  clear(embedHost);
  const built = (await manifest)[car.id];
  if (current !== car) return;
  if (!built) { showEmbed(car); return; }
  const url = `${import.meta.env.BASE_URL}cars/${car.id}/model.glb?v=${built.hash}`;
  const p = car.info?.parsed;
  const lengthM = targetLength(car.year, p?.lengthMm ?? null, p?.wheelbaseMm ?? null, car.model?.fit?.lengthM);
  setStatus('Loading model…');
  progress.style.setProperty('--p', '0');
  try {
    const s = await viewer.load(url, lengthM, car.model?.fit, (f) => progress.style.setProperty('--p', String(f)));
    if (current !== car) return;
    setStatus(null);
    stats.textContent = `${Math.round(s.triangles).toLocaleString('en')} triangles · ${s.materials} materials · ${s.textures} textures · ${s.sizeM.z.toFixed(2)} m long`;
  } catch (e) {
    if ((e as Error).message === 'superseded' || current !== car) return;
    console.error(e);
    setStatus('Could not load the model.');
  }
}

function select(id: string): void {
  const car = carById(id) ?? CARS[0];
  if (car === current) return;
  current = car;
  document.title = `${car.name} (${car.year}) · Open-Wheel Archive`;
  timeline.setActive(car.id);
  renderPanel($('#panel'), car);
  $('#stage-title').textContent = car.name;
  $('#stage-year').textContent = String(car.year);
  stats.textContent = '';
  if (!car.model) {
    stage.dataset.mode = 'none';
    viewer.reset();
    clear(embedHost);
    setStatus('No 3D model found for this car yet.');
    return;
  }
  if (car.model.kind === 'sketchfab') showEmbed(car);
  else void showGlb(car);
}

function step(delta: number): void {
  const i = CARS.findIndex((c) => c === current);
  const next = CARS[(i + delta + CARS.length) % CARS.length];
  location.hash = `#/${next.id}`;
}

function openCredits(): void {
  const dlg = $('#credits') as unknown as HTMLDialogElement;
  const body = dlg.querySelector('.credits-body')!;
  clear(body);
  body.append(
    h('p', null, 'Specs and records are facts from Wikipedia infoboxes (each car links its article revision). Descriptions are original. ',
      'Team, sponsor and championship names and marks belong to their owners; this is a non-commercial fan project with no affiliation.'),
    ...CARS.filter((c) => c.model).map((c) => h('div.credits-car', null, h('h3', null, `${c.name} (${c.year})`), modelCredit(c.model))),
  );
  dlg.showModal();
}

window.addEventListener('hashchange', () => select(location.hash.replace(/^#\/?/, '')));
window.addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).closest('input, textarea, dialog[open]')) return;
  if (e.key === '/') { e.preventDefault(); search.focus(); return; }
  if (e.key === 'ArrowRight') step(1);
  if (e.key === 'ArrowLeft') step(-1);
});
$('#prev').addEventListener('click', () => step(-1));
$('#next').addEventListener('click', () => step(1));
$('#reset-view').addEventListener('click', () => viewer.resetView());
$('#spin').addEventListener('click', (e) => {
  viewer.autoRotate = !viewer.autoRotate;
  (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(viewer.autoRotate));
});
$('#credits-btn').addEventListener('click', openCredits);

const search = $('#search') as HTMLInputElement;
search.placeholder = `Search ${CARS.length} cars: name, team or year`;
search.addEventListener('input', () => timeline.filter(search.value));
search.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const first = timeline.filter(search.value)[0];
    if (first) location.hash = `#/${first}`;
  } else if (e.key === 'Escape') {
    search.value = '';
    timeline.filter('');
    search.blur();
  }
});
$('#credits-close').addEventListener('click', () => ($('#credits') as unknown as HTMLDialogElement).close());

select(location.hash.replace(/^#\/?/, '') || 'lotus-49');
