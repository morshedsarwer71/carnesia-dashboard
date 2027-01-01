import { HttpClient, HttpContext } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { MessageService } from '@core/message.service';
import { Confirm } from '@shared/confirm';
import { Field } from '@shared/record-dialog';
import { firstValueFrom } from 'rxjs';

const API = '/api/v1/admin';

/** What coupons, offers, combos and campaigns have in common. Times are those of Dhaka. */
export interface Promotion {
  isOn: boolean;
  from: string;
  to: string;
}

/** The calls are the same for all four, each under its own path. */
@Service()
export class PromotionsApi {
  private readonly http = inject(HttpClient);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);

  get = <T>(path: string, params: Record<string, string> = {}) =>
    firstValueFrom(
      this.http.get<T>(`${API}/${path}`, {
        params,
        context: new HttpContext().set(SHOWS_OWN_ERROR, true),
      })
    );

  /** Changes the one at the path when `isNew` is false, and adds one otherwise. */
  save = (path: string, isNew: boolean, body: object) =>
    firstValueFrom(
      isNew ? this.http.post(`${API}/${path}`, body) : this.http.put(`${API}/${path}`, body)
    );

  /** True when it worked. The interceptor shows why it did not. */
  async switch(path: string, isOn: boolean): Promise<boolean> {
    try {
      await firstValueFrom(this.http.put(`${API}/${path}/switch`, { isOn }));
      return true;
    } catch {
      return false;
    }
  }

  async remove(path: string, name: string): Promise<boolean> {
    const ask = { text: 'promo.ask_delete', params: { name }, yes: 'delete' };
    if (!(await firstValueFrom(this.confirm.ask(ask)))) return false;
    try {
      await firstValueFrom(this.http.delete(`${API}/${path}`));
      this.messages.done('promo.deleted');
      return true;
    } catch {
      return false;
    }
  }
}

/** Is it on, and is it on now? */
export function stateOf({ isOn, from, to }: Promotion, now = dhakaNow()) {
  if (momentOf(to) < now) return 'over';
  if (!isOn) return 'off';
  return momentOf(from) > now ? 'later' : 'on';
}

/** As the API writes times: without a zone, in Dhaka. */
export const dhakaNow = (addDays = 0) =>
  new Date(Date.now() + (addDays * 24 + 6) * 3_600_000).toISOString().slice(0, 16);

/** The value of a field for a day and a time. */
export const momentOf = (time: string) => time.slice(0, 16);

interface Period {
  from: string;
  to: string;
}

export const periodFields = <T extends Period>(): Field<T>[] => [
  { key: 'from', label: 'promo.from', kind: 'moment', required: true },
  { key: 'to', label: 'promo.to', kind: 'moment', required: true },
];

export const wrongPeriod = ({ from, to }: Period) => (to <= from ? 'promo.ends_first' : null);

export const PERCENT_OR_TAKA = [
  { value: false, label: 'promo.taka' },
  { value: true, label: 'promo.percent' },
];
