// Bottom strip: every car in date order, grouped by decade.
import type { Car } from '../data/cars.ts';
import { h, clear } from './dom.ts';

export class Timeline {
  private readonly cards = new Map<string, HTMLAnchorElement>();
  private readonly haystack = new Map<string, string>();

  private readonly root: HTMLElement;

  constructor(root: HTMLElement, cars: Car[]) {
    this.root = root;
    clear(root);
    const track = h('div.timeline-track');
    let decade = -1;
    let group: HTMLElement | null = null;
    for (const car of cars) {
      if (car.decade !== decade) {
        decade = car.decade;
        group = h('div.decade', null, h('div.decade-label', null, `${decade}s`), h('div.decade-cars'));
        track.append(group);
      }
      const card = h('a.car-card', { href: `#/${car.id}`, 'data-id': car.id, title: car.name },
        car.model?.thumb
          ? h('img.car-card-thumb', { src: car.model.thumb, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' })
          : h('span.car-card-thumb'),
        h('span.car-card-year', null, car.year),
        h('span.car-card-name', null, car.name.replace(/\s*".*"$/, '')),
        h('span.car-card-model', { 'data-kind': car.model?.kind ?? 'none' }),
      );
      this.cards.set(car.id, card);
      this.haystack.set(car.id, `${car.name} ${car.constructor} ${car.year} ${car.decade}s`.toLowerCase());
      group!.querySelector('.decade-cars')!.append(card);
    }
    for (const g of track.querySelectorAll('.decade')) {
      const n = g.querySelectorAll('.car-card').length;
      const label = g.querySelector('.decade-label')!;
      label.textContent = `${label.textContent} · ${n}`;
    }
    root.append(track);
  }

  /** Show only cars whose name, team or year contains every word of the query. Returns the matches. */
  filter(query: string, only?: Set<string>): string[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const shown: string[] = [];
    for (const [id, card] of this.cards) {
      const ok = (!only || only.has(id)) && words.every((w) => this.haystack.get(id)!.includes(w));
      card.hidden = !ok;
      if (ok) shown.push(id);
    }
    for (const group of this.root.querySelectorAll<HTMLElement>('.decade')) {
      group.hidden = !group.querySelector('.car-card:not([hidden])');
    }
    return shown;
  }

  /** Mark which model a card will actually show ('glb' only when the file is built). */
  setKind(id: string, kind: 'glb' | 'sketchfab' | 'none'): void {
    this.cards.get(id)?.querySelector('.car-card-model')?.setAttribute('data-kind', kind);
  }

  setActive(id: string): void {
    for (const [cid, el] of this.cards) el.classList.toggle('active', cid === id);
    // Scroll only the strip itself: scrollIntoView would also scroll the page on narrow layouts.
    const card = this.cards.get(id);
    if (!card) return;
    const strip = this.root;
    const left = card.getBoundingClientRect().left - strip.getBoundingClientRect().left + strip.scrollLeft;
    strip.scrollTo({ left: left - (strip.clientWidth - card.offsetWidth) / 2, behavior: 'smooth' });
  }
}
