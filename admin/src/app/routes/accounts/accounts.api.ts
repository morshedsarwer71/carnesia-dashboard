import { HttpClient, HttpContext, httpResource } from '@angular/common/http';
import { Service, Signal, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { StoreDetails } from '@shared/store-details';
import { firstValueFrom } from 'rxjs';

const API = '/api/v1/admin';
const ownError = () => new HttpContext().set(SHOWS_OWN_ERROR, true);

/** Who holds money of the merchant, as it stands in an address. */
export type Source = 'couriers' | 'stores';

/** A courier or store with money to hand over. */
export interface Holder {
  id: number;
  name: string;
  /** How many orders or bills. */
  count: number;
  amount: number;
  since: string;
}

/** An order or a bill whose money has not come yet. */
export interface OpenLine {
  code: string;
  day: string;
  customerName: string | null;
  /** The tracking number of an order, or how a bill was paid. */
  detail: string | null;
  /** Below 0 for a bill that was settled before goods came back. */
  amount: number;
}

/** How money came in. */
export interface Receipt {
  received: number;
  charge: number;
  chargeTypeId: number | null;
  bankId: number | null;
  paymentMethodId: number | null;
  day: string;
  reference: string;
  note: string;
}

export interface SettlementLine {
  code: string;
  source: 'Couriers' | 'Stores';
  holderName: string;
  madeAt: string;
  day: string;
  count: number;
  total: number;
  received: number;
  charge: number;
  left: number;
}

export interface SettlementDetails {
  settlement: SettlementLine;
  lines: { code: string; amount: number }[];
  receipts: {
    id: number;
    day: string;
    received: number;
    charge: number;
    chargeType: string | null;
    bank: string | null;
    paymentMethod: string | null;
    reference: string | null;
    note: string | null;
    notedBy: string | null;
  }[];
}

export interface Choice {
  id: number;
  name: string;
}

export interface Choices {
  banks: Choice[];
  paymentMethods: Choice[];
  chargeTypes: Choice[];
}

export interface Bank {
  id: number;
  name: string;
  accountNumber: string;
  address: string;
  phone: string | null;
}

export interface VendorBalance {
  id: number;
  name: string;
  phone: string | null;
  received: number;
  returned: number;
  paid: number;
  /** Below 0 when it was paid in advance. */
  owes: number;
  /** The part that is to be paid by today. */
  due: number;
  /** Goods on consignment that are not sold yet. */
  unsold: number;
}

export interface VendorPurchase {
  code: string;
  orderedAt: string;
  received: number;
  paid: number;
  type: string;
  payBy: string | null;
  /** What is left to pay. Payments to the account cover first what is due first. */
  open: number;
  unsold: number;
}

export interface VendorAccount {
  balance: VendorBalance;
  bankAccount: string | null;
  purchases: VendorPurchase[];
  returns: { code: string; day: string | null; amount: number }[];
  payments: VendorPayment[];
}

export interface VendorPayment {
  id: number;
  day: string;
  amount: number;
  purchaseCode: string;
  paidFrom: string;
  note: string;
  notedBy: string | null;
}

export interface Store extends StoreDetails {
  id: number;
  name: string;
  initial: string | null;
  address: string;
  phone: string;
  chargesVat: boolean;
  vatNumber: string | null;
  /** Orders of the website leave from here. */
  isCentral: boolean;
}

export interface VatChange {
  storeName: string;
  isOn: boolean;
  changedAt: string;
  changedBy: string | null;
}

/** The lists that money is noted with, as they stand in an address. */
export type NameList = 'payment-methods' | 'charge-types';

@Service()
export class AccountsApi {
  private readonly http = inject(HttpClient);

  holders = (source: Source) => this.get<Holder[]>(`money/${source}/holders`);
  open = (source: Source, id: string) =>
    this.get<{ holder: Holder; lines: OpenLine[] }>(
      `money/${source}/holders/${encodeURIComponent(id)}/open`
    );
  settle = (source: Source, id: string, body: object) =>
    this.send('POST', `money/${source}/holders/${encodeURIComponent(id)}/settlements`, body);
  settlements = (params: Signal<Record<string, string | number | boolean>>) =>
    this.list<SettlementLine>('money/settlements', params);
  settlement = (code: string) =>
    this.get<SettlementDetails>(`money/settlements/${encodeURIComponent(code)}`);
  addReceipt = (code: string, body: Receipt) =>
    this.send('POST', `money/settlements/${encodeURIComponent(code)}/receipts`, body);

  /** Asked for by a button, so the interceptor shows what goes wrong. */
  choices = () => firstValueFrom(this.http.get<Choices>(`${API}/money/choices`));
  banks = () => this.get<Bank[]>('money/banks');
  saveBank = (id: number | null, body: object) => this.save('money/banks', id, body);
  saveName = (list: NameList, id: number | null, name: string) =>
    this.save(`money/${list}`, id, { name });

  vendors = (params: Signal<Record<string, string | number | boolean>>) =>
    this.list<VendorBalance>('vendor-accounts/list', params);
  vendor = (id: string) =>
    this.get<VendorAccount>(`vendor-accounts/${encodeURIComponent(id)}/overview`);
  payVendor = (id: number, body: object) =>
    this.send('POST', `vendor-accounts/${id}/payments`, body);
  removePayment = (id: number, payment: number) =>
    this.send('DELETE', `vendor-accounts/${id}/payments/${payment}`);

  stores = () => this.get<Store[]>('stores/profiles');
  saveStore = (id: number | null, body: object) => this.save('stores/profiles', id, body);
  chargeVat = (id: number, on: boolean) => this.send('PUT', `stores/profiles/${id}/vat/${on}`);
  vatChanges = () => this.get<VatChange[]>('stores/profiles/vat-changes');

  private list = <T>(path: string, params: Signal<Record<string, string | number | boolean>>) =>
    httpResource<T[]>(() => ({ url: `${API}/${path}`, params: params(), context: ownError() }));
  private get = <T>(path: string) =>
    firstValueFrom(this.http.get<T>(`${API}/${path}`, { context: ownError() }));
  private save = (path: string, id: number | null, body: object) =>
    id === null ? this.send('POST', path, body) : this.send('PUT', `${path}/${id}`, body);
  private send = (method: string, path: string, body?: object) =>
    firstValueFrom(
      this.http.request(method, `${API}/${path}`, { body: body ?? null, responseType: 'text' })
    );
}
