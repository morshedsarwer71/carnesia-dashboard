import { Service, computed, effect, inject, signal } from '@angular/core';
import { AuthService } from '@core/auth.service';
import { readJson, writeJson } from '@core/storage';
import { PieceOnSale } from '../pos.models';

/** A bill that is not paid yet. */
export interface Draft {
  pieces: PieceOnSale[];
  phone: string;
  name: string;
  coupon: string;
}

export const EMPTY: Draft = { pieces: [], phone: '', name: '', coupon: '' };

interface Kept {
  now: Draft;
  held: Draft[];
}

/**
 * The bill at the till and those put aside, for instance while a customer fetches something more.
 * They are kept in this browser for each user, so leaving the page or a reload loses nothing.
 */
@Service()
export class Drafts {
  private readonly username = inject(AuthService).user()!.username;
  private readonly key = `pos-drafts-${this.username}`;
  private readonly kept = signal<Kept>(readJson<Kept>(this.key) ?? { now: EMPTY, held: [] });

  readonly now = computed(() => this.kept().now);
  readonly held = computed(() => this.kept().held);

  constructor() {
    effect(() => writeJson(this.key, this.kept()));
  }

  change(part: Partial<Draft>) {
    this.kept.update(x => ({ ...x, now: { ...x.now, ...part } }));
  }

  clear() {
    this.kept.update(x => ({ ...x, now: EMPTY }));
  }

  hold() {
    this.kept.update(x => ({ now: EMPTY, held: [...x.held, x.now] }));
  }

  /** Takes a bill back to the till. The one that is there is put aside, unless it is empty. */
  resume(index: number) {
    this.kept.update(({ now, held }) => {
      const others = held.filter((_, i) => i !== index);
      return { now: held[index], held: now.pieces.length ? [...others, now] : others };
    });
  }
}
