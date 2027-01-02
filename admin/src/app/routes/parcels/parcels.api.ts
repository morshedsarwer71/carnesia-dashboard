import { HttpClient, HttpContext, httpResource } from '@angular/common/http';
import { Service, Signal, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { firstValueFrom } from 'rxjs';
import {
  BillLine,
  Booked,
  CourierKey,
  CourierState,
  CourierStore,
  Invoice,
  InvoiceLine,
  Label,
  MoneySummary,
  OrderParcel,
  ParcelDetails,
  ParcelForm,
  ParcelLine,
  ParcelSummary,
} from './parcels.models';

const PARCELS = '/api/v1/admin/parcels';
const MONEY = '/api/v1/admin/parcel-money';
const COURIERS = '/api/v1/admin/courier-accounts';
/** The largest page that the API gives. */
const MOST_AT_ONCE = 200;
const ownError = () => new HttpContext().set(SHOWS_OWN_ERROR, true);
type Params = Record<string, string | number | boolean>;

@Service()
export class ParcelsApi {
  private readonly http = inject(HttpClient);

  list = (params: Signal<Params>) =>
    httpResource<ParcelLine[]>(() => ({
      url: `${PARCELS}/list`,
      params: params(),
      context: ownError(),
    }));
  summary = () =>
    httpResource<ParcelSummary>(() => ({ url: `${PARCELS}/summary`, context: ownError() }));
  one = (id: number) => this.get<ParcelDetails>(`${PARCELS}/${id}/overview`);
  labels = (ids: string) => this.get<Label[]>(`${PARCELS}/labels`, { ids });
  /** The id of another parcel that waits to be looked at. */
  nextDraft = async (id: number) =>
    (
      await this.get<ParcelLine[]>(`${PARCELS}/list`, { status: 'draft', page: 1, pageSize: 2 })
    ).find(x => x.id !== id)?.id ?? null;
  /** A photo needs the login, so it cannot simply stand in a page. */
  photo = (id: number, reading: number) =>
    firstValueFrom(
      this.http.get(`${PARCELS}/${id}/photos/${reading}`, {
        responseType: 'blob',
        context: ownError(),
      })
    );

  takePhotos = (photos: string[]) => this.post<Taken>(`${PARCELS}/photos`, { photos });
  takeText = (text: string) => this.post<Taken>(`${PARCELS}/texts`, { text });
  typeIn = (form: ParcelForm) => this.post<number>(`${PARCELS}/typed`, form);
  addPhoto = (id: number, photo: string) => this.do(`${PARCELS}/${id}/photos`, { photos: [photo] });
  readAgain = (id: number) => this.do(`${PARCELS}/${id}/read`);
  join = (ids: number[]) => this.do(`${PARCELS}/join`, { ids });
  change = (id: number, form: ParcelForm) =>
    firstValueFrom(this.http.put(`${PARCELS}/${id}`, form, { responseType: 'text' }));
  remove = (id: number) =>
    firstValueFrom(this.http.delete(`${PARCELS}/${id}`, { responseType: 'text' }));
  book = (id: number, courier: string, evenIfTwice: boolean) =>
    this.post<Booked>(`${PARCELS}/${id}/book`, { courier, evenIfTwice });
  choices = () => this.get<{ key: string; name: string; ready: boolean }[]>(`${PARCELS}/couriers`);
  ofOrders = (codes: string[]) =>
    this.get<OrderParcel[]>(`${PARCELS}/of-orders`, { codes: codes.join(',') });
  /** Gives a packed order to a courier, with what the order already says. */
  bookOrder = (code: string, courier: string, evenIfTwice: boolean) =>
    firstValueFrom(
      this.http.post<Booked>(
        `${PARCELS}/of-orders/book`,
        { code, courier, evenIfTwice },
        { context: ownError() }
      )
    );
  settle = (id: number, consignmentId: string | null) =>
    this.do(`${PARCELS}/${id}/settle`, { consignmentId });
  setStep = (id: number, body: { status: string; collected: number | null; reason: string }) =>
    this.do(`${PARCELS}/${id}/status`, body);
  receiveBack = (id: number) => this.do(`${PARCELS}/${id}/received-back`);

  money = (params: Signal<Params>) =>
    httpResource<MoneySummary>(() => ({
      url: `${MONEY}/summary`,
      params: params(),
      context: ownError(),
    }));
  invoices = (params: Signal<Params>) =>
    httpResource<Invoice[]>(() => ({
      url: `${MONEY}/invoices`,
      params: params(),
      context: ownError(),
    }));
  invoice = (id: Signal<string>) =>
    httpResource<Invoice>(() => ({ url: `${MONEY}/invoices/${id()}`, context: ownError() }));
  invoiceLines = (id: Signal<string>, params: Signal<Params>) =>
    httpResource<InvoiceLine[]>(() => ({
      url: `${MONEY}/invoices/${id()}/lines`,
      params: params(),
      context: ownError(),
    }));
  allInvoiceLines = async (id: number) => {
    const all: InvoiceLine[] = [];
    for (let page = 1; ; page++) {
      const some = await firstValueFrom(
        this.http.get<InvoiceLine[]>(`${MONEY}/invoices/${id}/lines`, {
          params: { page, pageSize: MOST_AT_ONCE },
        })
      );
      all.push(...some);
      if (some.length < MOST_AT_ONCE) return all;
    }
  };
  saveInvoice = (body: {
    courier: string;
    number: string;
    issuedOn: string | null;
    stated: number | null;
    lines: BillLine[];
  }) => this.post<{ id: number; notFound: string[]; onOther: string[] }>(`${MONEY}/invoices`, body);
  receive = (id: number, body: { amount: number; reference: string }) =>
    this.do(`${MONEY}/invoices/${id}/received`, body);
  changeMoney = (id: number, body: Record<string, number | null>) =>
    firstValueFrom(this.http.put(`${MONEY}/parcels/${id}`, body, { responseType: 'text' }));

  couriers = () => this.get<CourierState[]>(COURIERS);
  courierStores = (courier: string) => this.get<CourierStore[]>(`${COURIERS}/${courier}/stores`);
  connect = (courier: string, keys: Partial<Record<CourierKey, string>>) =>
    this.do(`${COURIERS}/${courier}/connect`, keys);
  changeCourier = (
    courier: string,
    body: { defaultWeight: number; stores: { storeId: number; courierStoreId: string }[] }
  ) => firstValueFrom(this.http.put(`${COURIERS}/${courier}`, body, { responseType: 'text' }));
  /** With a secret that the courier made, or null for a new one. */
  newHook = (courier: string, secret: string | null) =>
    this.post<{ path: string; secret: string }>(`${COURIERS}/${courier}/updates`, { secret });
  disconnect = (courier: string) =>
    firstValueFrom(this.http.delete(`${COURIERS}/${courier}`, { responseType: 'text' }));

  private get = <T>(url: string, params: Params = {}) =>
    firstValueFrom(this.http.get<T>(url, { params, context: ownError() }));
  private post = <T>(url: string, body: object) => firstValueFrom(this.http.post<T>(url, body));
  private do = (url: string, body: object = {}) =>
    firstValueFrom(this.http.post(url, body, { responseType: 'text' }));
}

interface Taken {
  id: number;
  /** An earlier parcel from the same photo or text. */
  seenBefore: number | null;
}
