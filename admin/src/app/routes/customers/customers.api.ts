import { HttpClient, HttpContext, httpResource } from '@angular/common/http';
import { Service, Signal, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { firstValueFrom } from 'rxjs';
import { OrderLine } from '../orders/orders.models';

const API = '/api/v1/admin/customers';
const ownError = () => new HttpContext().set(SHOWS_OWN_ERROR, true);

export interface CustomerLine {
  customerId: number;
  name: string;
  phone: string | null;
  email: string | null;
  joinedAt: string | null;
  orders: number;
  bills: number;
  spent: number;
  /** For goods bought on credit at the till. */
  owes: number;
}

export interface CustomerDetails {
  customer: CustomerLine;
  address: string | null;
  failedOrders: number;
  orders: OrderLine[];
  bills: { code: string; soldAt: string; storeName: string; total: number; due: number }[];
  addresses: {
    id: number;
    name: string;
    phoneNumber: string;
    street: string;
    zone: string;
    district: string;
  }[];
  feedback: (Record<Mark, number> & {
    id: number;
    orderCode: string;
    notedAt: string;
    text: string;
  })[];
  awaitingFeedback: string[];
}

export const MARKS = ['delivery', 'packaging', 'productQuality', 'customerSupport'] as const;
export type Mark = (typeof MARKS)[number];

@Service()
export class CustomersApi {
  private readonly http = inject(HttpClient);

  list = (params: Signal<Record<string, string | number>>) =>
    httpResource<CustomerLine[]>(() => ({
      url: `${API}/list`,
      params: params(),
      context: ownError(),
    }));

  one = (id: string) =>
    firstValueFrom(
      this.http.get<CustomerDetails>(`${API}/${encodeURIComponent(id)}/overview`, {
        context: ownError(),
      })
    );
  add = (profile: object) => firstValueFrom(this.http.post<number>(`${API}/new`, profile));
  change = (id: number, profile: object) =>
    firstValueFrom(this.http.put(`${API}/${id}/profile`, profile));
  noteFeedback = (feedback: object) => firstValueFrom(this.http.post(`${API}/feedback`, feedback));
}
