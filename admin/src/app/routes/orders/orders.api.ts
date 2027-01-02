import { HttpClient, HttpContext, httpResource } from '@angular/common/http';
import { Service, Signal, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { firstValueFrom } from 'rxjs';
import {
  Area,
  AreaFields,
  ComboChoice,
  Courier,
  CourierFields,
  Customer,
  Dispatch,
  District,
  Invoice,
  NewOrder,
  OrderChange,
  OrderCount,
  OrderDetails,
  OrderLine,
  PackLine,
  PickList,
  PickListLine,
  ProductChoice,
  Quote,
  QuoteRequest,
  ReturnedPiece,
  Sellable,
  StaffChoice,
} from './orders.models';
import { TakenGoods } from '../warehouse/warehouse.models';

const API = '/api/v1/admin';

@Service()
export class OrdersApi {
  private readonly http = inject(HttpClient);

  /** Call it where a component is created. It loads again whenever the query changes. */
  orders = (query: Signal<Record<string, string | number>>) =>
    httpResource<OrderLine[]>(() => ({
      url: `${API}/orders/list`,
      params: Object.fromEntries(Object.entries(query()).filter(x => x[1] !== '')),
      context: new HttpContext().set(SHOWS_OWN_ERROR, true),
    }));
  /** The newest few orders of a phone number, or the one with this number. */
  find = (text: string) => this.get<OrderLine[]>('orders/list', { text, page: 1, pageSize: 5 });
  counts = () => this.get<OrderCount[]>('orders/counts');
  order = (code: string) => this.get<OrderDetails>(`orders/${code}/overview`);

  /** Null when nobody has this phone number. */
  customer = (phoneNumber: string) =>
    this.get<Customer | null>(`orders/customer/${encodeURIComponent(phoneNumber)}`);
  /** Combos come first: they are few, and each holds several products. */
  sellables = async (text: string): Promise<Sellable[]> => {
    const [products, combos] = await Promise.all([
      this.get<ProductChoice[]>('orders/product-choices', { text }),
      this.get<ComboChoice[]>('orders/combo-choices', { text, page: 1, pageSize: 5 }),
    ]);
    return [
      ...combos.map(x => ({
        productId: null,
        productCode: x.comboCode,
        productName: x.name,
        sku: x.code,
        stock: null,
        price: x.price,
      })),
      ...products,
    ];
  };
  quote = (order: QuoteRequest) =>
    firstValueFrom(this.http.post<Quote>(`${API}/orders/quote`, order));

  /** Gives the number of the new order. */
  take = (order: NewOrder) => this.send('post', 'orders/new', order);
  change = (code: string, order: OrderChange) => this.send('put', `orders/${code}/contents`, order);
  verify = (code: string) => this.send('post', `orders/${code}/verification`);
  reopen = (code: string) => this.send('delete', `orders/${code}/verification`);
  hold = (code: string, text: string) => this.send('post', `orders/${code}/hold`, { text });
  release = (code: string) => this.send('delete', `orders/${code}/hold`);
  cancel = (code: string) => this.send('post', `orders/${code}/cancellation`);
  addNote = (code: string, text: string) => this.send('post', `orders/${code}/notes`, { text });

  pickLists = (query: Signal<Record<string, string | number>>) =>
    httpResource<PickListLine[]>(() => ({
      url: `${API}/pick-lists/list`,
      params: query(),
      context: new HttpContext().set(SHOWS_OWN_ERROR, true),
    }));
  pickList = (code: string) => this.get<PickList>(`pick-lists/${code}/progress`);
  /** Gives the number of the new list. */
  addPickList = (codes: string[]) => this.send('post', 'pick-lists/new', { codes });
  leavePickList = (pickList: string, code: string) =>
    this.send('delete', `pick-lists/${pickList}/orders/${code}`);

  parcel = (code: string) => this.get<PackLine[]>(`orders/${code}/parcel`);
  /** The scan box shows what goes wrong. */
  pack = (code: string, label: string, quantity: number) =>
    firstValueFrom(
      this.http.post<TakenGoods>(
        `${API}/orders/${code}/parcel/pieces`,
        { code: label, quantity },
        { context: new HttpContext().set(SHOWS_OWN_ERROR, true) }
      )
    );
  unpack = (code: string, uid: string) =>
    this.send('delete', `orders/${code}/parcel/pieces/${encodeURIComponent(uid)}`);
  unpackAll = (code: string) => this.send('delete', `orders/${code}/parcel`);
  finishParcel = (code: string) => this.send('post', `orders/${code}/parcel/finish`);

  staffChoices = () => this.get<StaffChoice[]>('couriers/staff-choices');
  couriers = () => this.get<Courier[]>('couriers/list');
  addCourier = async (courier: CourierFields) =>
    Number(await this.send('post', 'couriers/new', courier));
  changeCourier = (id: number, courier: CourierFields) =>
    this.send('put', `couriers/${id}`, courier);
  dispatch = (dispatch: Dispatch) => this.send('post', 'dispatch/new', dispatch);
  deliver = (codes: string[]) => this.send('post', 'dispatch/delivered', { codes });
  sendAgain = (code: string, text: string) =>
    this.send('post', `orders/${code}/second-try`, { text });
  takeBack = (code: string, pieces: ReturnedPiece[], reason: string | null) =>
    this.send('post', `orders/${code}/returned-pieces`, { pieces, reason });

  invoice = (code: string) => this.get<Invoice>(`orders/${code}/invoice`);
  invoicesOf = (pickList: string) => this.get<Invoice[]>(`pick-lists/${pickList}/invoices`);

  areas = () => this.get<Area[]>('delivery-areas');
  districts = () => this.get<District[]>('districts');
  addArea = (area: AreaFields) => this.send('post', 'delivery-areas', area);
  changeArea = (id: number, area: AreaFields) => this.send('put', `delivery-areas/${id}`, area);

  private get = <T>(path: string, params: Record<string, string | number> = {}) =>
    firstValueFrom(this.http.get<T>(`${API}/${path}`, { params }));

  private send = (method: 'post' | 'put' | 'delete', path: string, body: unknown = null) =>
    firstValueFrom(this.http.request(method, `${API}/${path}`, { body, responseType: 'text' }));
}
