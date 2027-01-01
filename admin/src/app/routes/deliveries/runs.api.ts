import { HttpClient, HttpContext, httpResource } from '@angular/common/http';
import { Service, Signal, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { firstValueFrom } from 'rxjs';

const API = '/api/v1/admin/runs';
const ownError = () => new HttpContext().set(SHOWS_OWN_ERROR, true);

/** What an own delivery man took along at one time. */
export interface RunLine {
  code: string;
  courierId: number;
  deliveryMan: string;
  phoneNumber: string;
  sentAt: string;
  orders: number;
  delivered: number;
  failed: number;
  toCollect: number;
  collected: number;
  /** When he handed over the money. */
  closedAt: string | null;
  cashReceived: number | null;
}

export interface Visit {
  orderCode: string;
  customerName: string;
  phoneNumber: string;
  address: string;
  instructions: string | null;
  pieces: number;
  toCollect: number;
  collected: number;
  /** Null while it is still to do. */
  doneAt: string | null;
  isDelivered: boolean;
  note: string | null;
}

export interface RunDetails {
  run: RunLine;
  closedBy: string | null;
  closeNote: string | null;
  visits: Visit[];
}

@Service()
export class RunsApi {
  private readonly http = inject(HttpClient);

  list = (params: Signal<Record<string, string | number | boolean>>) =>
    httpResource<RunLine[]>(() => ({
      url: `${API}/list`,
      params: params(),
      context: ownError(),
    }));
  one = (code: string) =>
    firstValueFrom(
      this.http.get<RunDetails>(`${API}/${encodeURIComponent(code)}/overview`, {
        context: ownError(),
      })
    );
  deliver = (code: string, order: string, body: { collected: number; note: string }) =>
    this.post(`${code}/orders/${order}/delivered`, body);
  fail = (code: string, order: string, text: string) =>
    this.post(`${code}/orders/${order}/failed`, { text });
  close = (code: string, body: { cashReceived: number; note: string }) =>
    this.post(`${code}/close`, body);

  private post = (path: string, body: object) =>
    firstValueFrom(this.http.post(`${API}/${path}`, body, { responseType: 'text' }));
}
