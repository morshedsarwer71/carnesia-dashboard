import { HttpClient, HttpContext, httpResource } from '@angular/common/http';
import { Service, Signal, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { Fees, MerchantBill, MerchantState, Usage } from '@shared/merchant-plan';
import { firstValueFrom } from 'rxjs';

const API = '/api/v1/admin/master';
const ownError = () => new HttpContext().set(SHOWS_OWN_ERROR, true);

export interface MerchantLine {
  id: number;
  code: string;
  name: string;
  state: MerchantState;
  createdAt: string;
  modules: string[];
  owes: number;
}

export interface MerchantList {
  rows: MerchantLine[];
  count: number;
  waiting: number;
  owed: number;
}

export interface MerchantDetails {
  id: number;
  code: string;
  name: string;
  state: MerchantState;
  createdAt: string;
  ownerName: string | null;
  phone: string | null;
  email: string | null;
  modules: string[];
  fees: Fees;
  hasOwnFees: boolean;
  freeUntil: string | null;
  note: string | null;
  /** The host name of its own website. */
  domain: string | null;
  usage: Usage[];
  bills: MerchantBill[];
}

export interface MerchantTerms {
  state: MerchantState;
  modules: string[];
  /** Null for the usual ones. */
  fees: Fees | null;
  freeUntil: string | null;
  note: string | null;
  /** The host name of its own website. */
  domain: string | null;
}

export interface UsualTerms {
  selfApprove: boolean;
  modules: string[];
  fees: Fees;
  freeDays: number;
}

/** For who runs the system. The API lets nobody else in. */
@Service()
export class MasterApi {
  private readonly http = inject(HttpClient);

  merchants = (params: Signal<Record<string, string>>) =>
    httpResource<MerchantList>(() => ({
      url: `${API}/merchants`,
      params: params(),
      context: ownError(),
    }));
  merchant = (id: Signal<string>) =>
    httpResource<MerchantDetails>(() => ({
      url: `${API}/merchants/${encodeURIComponent(id())}`,
      context: ownError(),
    }));
  usual = () => httpResource<UsualTerms>(() => ({ url: `${API}/settings`, context: ownError() }));
  bills = (params: Signal<Record<string, string | boolean>>) =>
    httpResource<MerchantBill[]>(() => ({
      url: `${API}/bills`,
      params: params(),
      context: ownError(),
    }));

  change = (id: number, terms: MerchantTerms) => this.put(`merchants/${id}`, terms);
  changeUsual = (terms: UsualTerms) => this.put('settings', terms);
  makeBills = (month: string) =>
    firstValueFrom(this.http.post<number>(`${API}/bills/${month}-01`, null));
  pay = (id: number, payment: object) => this.put(`bills/${id}/payment`, payment);
  unpay = (id: number) => this.delete(`bills/${id}/payment`);
  remove = (id: number) => this.delete(`bills/${id}`);

  private put = (path: string, body: object) =>
    firstValueFrom(this.http.put(`${API}/${path}`, body, { responseType: 'text' }));
  private delete = (path: string) =>
    firstValueFrom(this.http.delete(`${API}/${path}`, { responseType: 'text' }));
}
