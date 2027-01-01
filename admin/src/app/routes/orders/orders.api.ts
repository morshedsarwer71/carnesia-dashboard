import { HttpClient, HttpContext, httpResource } from '@angular/common/http';
import { Service, Signal, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { firstValueFrom } from 'rxjs';
import {
  Area,
  AreaFields,
  ComboChoice,
  Customer,
  District,
  NewOrder,
  OrderChange,
  OrderCount,
  OrderDetails,
  OrderLine,
  ProductChoice,
  Quote,
  QuoteRequest,
  Sellable,
} from './orders.models';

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

  areas = () => this.get<Area[]>('delivery-areas');
  districts = () => this.get<District[]>('districts');
  addArea = (area: AreaFields) => this.send('post', 'delivery-areas', area);
  changeArea = (id: number, area: AreaFields) => this.send('put', `delivery-areas/${id}`, area);

  private get = <T>(path: string, params: Record<string, string | number> = {}) =>
    firstValueFrom(this.http.get<T>(`${API}/${path}`, { params }));

  private send = (method: 'post' | 'put' | 'delete', path: string, body: unknown = null) =>
    firstValueFrom(this.http.request(method, `${API}/${path}`, { body, responseType: 'text' }));
}
