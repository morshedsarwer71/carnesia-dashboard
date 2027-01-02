import { Service, computed, effect, inject, signal } from '@angular/core';
import { AuthService } from '@core/auth.service';
import { readJson, writeJson } from '@core/storage';
import { Approval, CartGoods, CartLoose, ExchangeDraft, Off } from '../pos.models';

/** A bill that is not paid yet. */
export interface Draft {
  goods: CartGoods[];
  /** Parts of packs, one line for each product. */
  loose: CartLoose[];
  /** The serial numbers of the pieces, by product code. */
  serials: Record<string, string[]>;
  exchange: ExchangeDraft | null;
  phone: string;
  name: string;
  coupon: string;
  /** How many of each combo, by its code. */
  combos: Record<string, number>;
  /** What the seller takes off each piece, by product code. */
  itemOff: Record<string, Off>;
  billOff: Off | null;
  approval: Approval | null;
}

export const EMPTY: Draft = {
  goods: [],
  loose: [],
  serials: {},
  exchange: null,
  phone: '',
  name: '',
  coupon: '',
  combos: {},
  itemOff: {},
  billOff: null,
  approval: null,
};

const isEmpty = (x: Draft) => !x.goods.length && !x.loose.length && !x.exchange;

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

  readonly now = computed<Draft>(() => ({ ...EMPTY, ...this.kept().now }));
  readonly held = computed<Draft[]>(() => this.kept().held.map(x => ({ ...EMPTY, ...x })));
  readonly empty = computed(() => isEmpty(this.now()));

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

  /** What is at the till is put aside, and a bill begins that older goods pay for in part. */
  exchange(exchange: ExchangeDraft, phone: string) {
    if (!this.empty()) this.hold();
    this.kept.update(x => ({ ...x, now: { ...EMPTY, exchange, phone } }));
  }

  /** Takes a bill back to the till. The one that is there is put aside, unless it is empty. */
  resume(index: number) {
    const empty = this.empty();
    this.kept.update(({ now, held }) => {
      const others = held.filter((_, i) => i !== index);
      return { now: held[index], held: empty ? others : [...others, now] };
    });
  }
}
