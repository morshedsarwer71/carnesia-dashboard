import { HttpClient, HttpContext, httpResource } from '@angular/common/http';
import { Service, Signal, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { firstValueFrom } from 'rxjs';
import {
  Bill,
  BillLine,
  ComboOnSale,
  CounterCustomer,
  GoodsOnSale,
  NewBill,
  Payment,
  Place,
  Refund,
  Debtor,
  DebtorLine,
} from './pos.models';

const API = '/api/v1/admin/pos';

type Query = Record<string, string | number | null>;

const given = (query: Query) =>
  Object.fromEntries(
    Object.entries(query).filter((x): x is [string, string | number] =>
      Boolean(x[1] !== null && x[1] !== '')
    )
  );

const ownError = () => new HttpContext().set(SHOWS_OWN_ERROR, true);

@Service()
export class PosApi {
  private readonly http = inject(HttpClient);

  /** The store of the user, its VAT and how one can pay. */
  place = () => firstValueFrom(this.http.get<Place>(`${API}/counter`));

  /** Whoever scans looks at the scan box, so the error is shown there. */
  goods = (code: string) =>
    firstValueFrom(
      this.http.get<GoodsOnSale>(`${API}/goods`, { params: { code }, context: ownError() })
    );

  combos = () => firstValueFrom(this.http.get<ComboOnSale[]>(`${API}/combos`));

  /** Null when nobody has this number yet. */
  customer = (phone: string) =>
    firstValueFrom(this.http.get<CounterCustomer | null>(`${API}/customer`, { params: { phone } }));

  couponValue = (code: string, amount: number, phone: string) =>
    firstValueFrom(
      this.http.get<number>(`${API}/coupon`, {
        params: given({ code, amount, phone }),
        context: ownError(),
      })
    );

  /** For a discount above the seller's limit. Gives the number to send with the bill. */
  approveDiscount = (username: string, password: string, percent: number) =>
    firstValueFrom(
      this.http.post<number>(
        `${API}/discount-approvals`,
        { username, password, percent },
        { context: ownError() }
      )
    );

  /** Gives the number of the bill. */
  sell = (bill: NewBill) =>
    firstValueFrom(this.http.post(`${API}/bills`, bill, { responseType: 'text' }));

  bill = (code: string) =>
    firstValueFrom(this.http.get<Bill>(`${API}/bills/${encodeURIComponent(code)}`));

  takeBack = (code: string, pieces: string[], refunds: Refund[], comment: string | null) =>
    firstValueFrom(
      this.http.post(
        `${API}/bills/${encodeURIComponent(code)}/returns`,
        { pieces, refunds, comment },
        { responseType: 'text' }
      )
    );

  /** Call it where a component is created. It loads again whenever the query changes. */
  bills = (query: Signal<Query>) =>
    httpResource<BillLine[]>(() => ({
      url: `${API}/bills/list`,
      params: given(query()),
      context: ownError(),
    }));

  /** Call it where a component is created, as `bills`. */
  debtors = (query: Signal<Query>) =>
    httpResource<DebtorLine[]>(() => ({
      url: `${API}/dues/list`,
      params: given(query()),
      context: ownError(),
    }));

  debtor = (id: string) =>
    firstValueFrom(
      this.http.get<Debtor>(`${API}/dues/${encodeURIComponent(id)}`, { context: ownError() })
    );

  receiveDue = (id: string, payment: Payment) =>
    firstValueFrom(
      this.http.post<number>(`${API}/dues/${encodeURIComponent(id)}/payments`, payment)
    );

  /** Null: as for everybody. */
  setDueLimit = (id: string, limit: number | null) =>
    firstValueFrom(
      this.http.put(
        `${API}/dues/${encodeURIComponent(id)}/limit`,
        { limit },
        { responseType: 'text' }
      )
    );
}
