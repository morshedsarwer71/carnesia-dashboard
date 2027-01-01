import { HttpClient, HttpContext, httpResource } from '@angular/common/http';
import { Service, Signal, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { firstValueFrom } from 'rxjs';
import {
  BinFields,
  BinLine,
  Choice,
  Delivery,
  LabelSet,
  NewPurchase,
  PurchaseLine,
  PurchaseProgress,
  StockLine,
  StockPlace,
  Store,
  Vendor,
  VendorFields,
} from './warehouse.models';

const API = '/api/v1/admin';

type Query = Record<string, string | number | boolean | null>;

/** What is null or empty is not asked for. */
const given = (query: Query) =>
  Object.fromEntries(
    Object.entries(query).filter((x): x is [string, string | number | boolean] =>
      Boolean(x[1] !== null && x[1] !== '')
    )
  );

@Service()
export class WarehouseApi {
  private readonly http = inject(HttpClient);

  stock = (query: Signal<Query>) => this.list<StockLine>('stock/list', query);
  bins = (query: Signal<Query>) => this.list<BinLine>('bins/list', query);
  purchases = (query: Signal<Query>) => this.list<PurchaseLine>('purchase-orders/list', query);

  stores = () => this.get<Store[]>('stores');
  places = (productCode: string) => this.get<StockPlace[]>(`stock/${productCode}/places`);
  findProducts = (text: string) =>
    this.get<StockLine[]>('stock/list', { text, page: 1, pageSize: 12 });

  /** The shelves in use of a store that have room. */
  freeBins = async (storeId: number) => {
    const all = await this.get<BinLine[]>('bins/list', { storeId, active: true, pageSize: 200 });
    return all.filter(x => x.currentStock < x.capacity);
  };
  bin = (id: number) => this.get<BinFields>(`bins/${id}`);
  addBin = (bin: BinFields) => this.send('post', 'bins', { ...bin, isActive: true });
  changeBin = (id: number, bin: BinFields) => this.send('put', `bins/${id}`, bin);
  toggleBin = (id: number) => this.send('post', `bins/${id}/toggle-active`);

  choices = () => this.get<{ vendors: Choice[]; stores: Choice[] }>('purchase-orders/choices');
  addPurchase = (purchase: NewPurchase) => this.send('post', 'purchase-orders', purchase);
  purchase = (code: string) => this.get<PurchaseProgress>(`purchase-orders/${code}/progress`);
  approve = (code: string) => this.send('post', `purchase-orders/${code}/approve`);
  cancel = (code: string) => this.send('post', `purchase-orders/${code}/cancel`);
  receive = (code: string, delivery: Delivery) =>
    this.send('post', `purchase-orders/${code}/deliveries`, delivery);

  /** Gives the ids of the label sets. */
  makeLabels = (
    code: string,
    labels: { productCode: string; quantity: number; expiryDate: string | null }[]
  ) => firstValueFrom(this.http.post<number[]>(`${API}/purchase-orders/${code}/labels`, labels));
  labelsOf = (code: string) => this.get<LabelSet[]>(`purchase-orders/${code}/labels`);
  labelSet = (id: number) => this.get<LabelSet>(`label-profiles/${id}/labels`);

  putAway = (code: string, binId: number, productCode: string, quantity: number) =>
    this.send('post', `purchase-orders/${code}/put-away`, { binId, productCode, quantity });

  vendors = () => this.get<Vendor[]>('vendors');
  addVendor = (vendor: VendorFields) => this.send('post', 'vendors', vendor);
  changeVendor = (id: number, vendor: VendorFields) => this.send('put', `vendors/${id}`, vendor);

  /** Call it where a component is created. It loads again whenever the query changes. */
  private list<T>(path: string, query: Signal<Query>) {
    return httpResource<T[]>(() => ({
      url: `${API}/${path}`,
      params: given(query()),
      context: new HttpContext().set(SHOWS_OWN_ERROR, true),
    }));
  }

  private get = <T>(path: string, query: Query = {}) =>
    firstValueFrom(this.http.get<T>(`${API}/${path}`, { params: given(query) }));

  private send = (method: 'post' | 'put', path: string, body: unknown = null) =>
    firstValueFrom(this.http[method](`${API}/${path}`, body, { responseType: 'text' }));
}
