// Photos (Wikimedia Commons, credited per licence) and references for the side panel.
import type { Car } from '../data/cars.ts';
import type { Photo } from '../data/types.ts';
import { h, clear } from './dom.ts';

/** Smaller standard-size Commons thumbnail for grids (falls back to the given URL). */
const small = (src: string) => src.replace(/\/\d+px-/, '/330px-');

/** "Photo: Author, CC BY-SA 2.0 (licence link), via Wikimedia Commons (file link)". */
export function photoCredit(p: Photo): HTMLElement {
  return h('p.photo-credit', null, 'Photo: ', p.author, ', ',
    p.licenceUrl ? h('a', { href: p.licenceUrl, target: '_blank', rel: 'noopener license' }, p.licence) : p.licence,
    ', via ', h('a', { href: p.page, target: '_blank', rel: 'noopener' }, 'Wikimedia Commons'));
}

/** Lead photo for the top of the panel. */
export function renderHero(car: Car, open: (i: number) => void): HTMLElement | null {
  const p = car.media?.photos[0];
  if (!p) return null;
  const img = h('img.hero-img', { src: p.src, alt: p.caption ?? car.name, loading: 'lazy', decoding: 'async', width: p.width, height: p.height, referrerpolicy: 'no-referrer' });
  const btn = h('button.hero-btn', { type: 'button', title: 'Enlarge photo' }, img);
  btn.addEventListener('click', () => open(0));
  return h('figure.hero', null, btn, h('figcaption', null, photoCredit(p)));
}

/** Thumbnail grid of the remaining photos. */
export function renderGallery(car: Car, open: (i: number) => void): HTMLElement | null {
  const photos = car.media?.photos ?? [];
  if (photos.length < 2) return null;
  const grid = h('div.gallery');
  photos.forEach((p, i) => {
    if (i === 0) return;
    const b = h('button.gallery-item', { type: 'button', title: p.caption ?? p.file },
      h('img', { src: small(p.src), alt: p.caption ?? '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' }));
    b.addEventListener('click', () => open(i));
    grid.append(b);
  });
  return h('section.panel-section', null, h('h2', null, `Photos (${photos.length})`), grid,
    h('p.muted.footnote', null, 'Freely licensed photos from Wikimedia Commons; click one for its author and licence.'));
}

/** Citations from the Wikipedia article, first six shown. */
export function renderReferences(car: Car): HTMLElement | null {
  const refs = car.info?.refs ?? [];
  if (!refs.length) return null;
  const item = (r: (typeof refs)[number]) => h('li', null,
    r.url ? h('a', { href: r.url, target: '_blank', rel: 'noopener nofollow' }, r.title) : r.title,
    r.source || r.date ? h('span.ref-meta', null, ` — ${[r.source, r.date].filter(Boolean).join(', ')}`) : null);
  const list = h('ol.refs', null, ...refs.slice(0, 6).map(item));
  const sec = h('section.panel-section', null, h('h2', null, `References (${refs.length})`), list);
  if (refs.length > 6) {
    const more = h('button.link-btn', { type: 'button' }, `Show all ${refs.length}`);
    more.addEventListener('click', () => { for (const r of refs.slice(6)) list.append(item(r)); more.remove(); });
    sec.append(more);
  }
  sec.append(h('p.muted.footnote', null, 'Sources cited by the Wikipedia article.'));
  return sec;
}

/** Wikipedia, Wikidata, Commons and F1DB links for the car. */
export function renderLinks(car: Car): HTMLElement {
  const a = (href: string, text: string) => h('a.link-chip', { href, target: '_blank', rel: 'noopener' }, text);
  const links: HTMLElement[] = [];
  if (car.info) links.push(a(car.info.url, 'Wikipedia'));
  if (car.media?.qid) links.push(a(`https://www.wikidata.org/wiki/${car.media.qid}`, `Wikidata ${car.media.qid}`));
  if (car.media?.commonsCategory) links.push(a(`https://commons.wikimedia.org/wiki/Category:${encodeURIComponent(car.media.commonsCategory.replace(/ /g, '_'))}`, 'Commons photos'));
  if (car.f1db) links.push(a('https://github.com/f1db/f1db', 'F1DB'));
  if (car.model) links.push(a(car.model.url, '3D model on Sketchfab'));
  return h('div.link-row', null, ...links);
}

/** One shared lightbox dialog for all photos. */
export class Lightbox {
  private readonly dlg: HTMLDialogElement;
  private readonly img: HTMLImageElement;
  private readonly caption: HTMLElement;
  private photos: Photo[] = [];
  private index = 0;

  constructor() {
    this.img = h('img.lightbox-img', { alt: '', referrerpolicy: 'no-referrer' });
    this.caption = h('div.lightbox-caption');
    const prev = h('button.icon.lb-prev', { type: 'button', 'aria-label': 'Previous photo' }, '‹');
    const next = h('button.icon.lb-next', { type: 'button', 'aria-label': 'Next photo' }, '›');
    const close = h('button.icon.lb-close', { type: 'button', 'aria-label': 'Close' }, '×');
    prev.addEventListener('click', () => this.show(this.index - 1));
    next.addEventListener('click', () => this.show(this.index + 1));
    close.addEventListener('click', () => this.dlg.close());
    this.dlg = h('dialog.lightbox', null, close, h('div.lightbox-stage', null, prev, this.img, next), this.caption) as HTMLDialogElement;
    this.dlg.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') this.show(this.index - 1);
      if (e.key === 'ArrowRight') this.show(this.index + 1);
    });
    this.dlg.addEventListener('click', (e) => { if (e.target === this.dlg) this.dlg.close(); });
    document.body.append(this.dlg);
  }

  open(photos: Photo[], i: number): void {
    this.photos = photos;
    this.show(i);
    if (!this.dlg.open) this.dlg.showModal();
  }

  private show(i: number): void {
    if (!this.photos.length) return;
    this.index = (i + this.photos.length) % this.photos.length;
    const p = this.photos[this.index];
    this.img.src = p.src;
    this.img.alt = p.caption ?? p.file;
    clear(this.caption);
    if (p.caption) this.caption.append(h('p', null, p.caption));
    this.caption.append(photoCredit(p), h('p.muted', null, `${this.index + 1} / ${this.photos.length}`));
  }
}
