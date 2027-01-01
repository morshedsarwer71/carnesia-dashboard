import { Service, inject, signal } from '@angular/core';
import { AuthService } from '@core/auth.service';
import { readJson, writeJson } from '@core/storage';
import { Line } from './order-lines';

/** A new order that was put aside, for instance until the customer calls again. */
export interface OrderDraft {
  /** When it was put aside. Also tells it from the others. */
  keptAt: number;
  phone: string;
  name: string;
  street: string;
  districtId: number | null;
  zoneId: number | null;
  lines: Line[];
  source: string;
  isExpress: boolean;
  coupon: string;
  instructions: string;
}

/** Kept in this browser for each user. Prices are worked out again when it is taken up. */
@Service()
export class OrderDrafts {
  private readonly key = `order-drafts-${inject(AuthService).user()!.username}`;
  private readonly kept = signal(readJson<OrderDraft[]>(this.key) ?? []);
  readonly all = this.kept.asReadonly();

  keep(draft: Omit<OrderDraft, 'keptAt'>) {
    this.save([{ ...draft, keptAt: Date.now() }, ...this.kept()]);
  }

  remove(keptAt: number) {
    this.save(this.kept().filter(x => x.keptAt !== keptAt));
  }

  private save(all: OrderDraft[]) {
    this.kept.set(all);
    writeJson(this.key, all.length ? all : null);
  }
}
