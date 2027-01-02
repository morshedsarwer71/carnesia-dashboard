import { HttpClient, HttpContext, httpResource } from '@angular/common/http';
import { Service, Signal, computed, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { AuthService } from '@core/auth.service';
import { MyStoresService } from '@core/my-stores';
import { firstValueFrom } from 'rxjs';
import { Store } from '../warehouse/warehouse.models';

const API = '/api/v1/admin/reports';

/** profit = sales - discount - returned - cost. Cost and profit are null for those who may not see them. */
export interface Figures {
  pieces: number;
  returnedPieces: number;
  sales: number;
  discount: number;
  returned: number;
  net: number;
  cost: number | null;
  profit: number | null;
}

export interface SalesRow extends Figures {
  /** A day, a month, a product code, the number of a store, brand or category, or "online". */
  key: string;
  name: string | null;
  sku: string | null;
}

export interface SalesReport {
  from: string;
  to: string;
  total: Figures;
  rows: SalesRow[];
  count: number;
}

export interface StockRow {
  productCode: string;
  name: string;
  sku: string;
  stock: number;
  sold: number;
  daysLeft: number | null;
  cost: number | null;
  lowestCost: number | null;
  highestCost: number | null;
  lastCost: number | null;
  value: number | null;
}

export interface StockReport {
  pieces: number;
  value: number | null;
  rows: StockRow[];
  count: number;
}

/** One product of a purchase. */
export interface PurchaseRow {
  creationDate: string;
  poCode: string;
  vendorName: string;
  recvWarehouse: string;
  productCode: string;
  productName: string;
  sku: string;
  liftingPrice: number;
  poQty: number;
  recvPoQty: number;
  notArrived: number;
  uidGenerated: number;
  inScanComplete: number;
}

export type Query = Record<string, string | number | boolean>;
const given = (query: Query) => Object.fromEntries(Object.entries(query).filter(x => x[1] !== ''));

@Service()
export class ReportsApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly mine = inject(MyStoresService);

  /** Without this permission the API only reports on the stores where the person works. */
  private readonly everyStore = computed(() => this.auth.can('reports.all-stores'));
  private readonly all = httpResource<Store[]>(
    () => (this.everyStore() ? '/api/v1/admin/stores' : undefined),
    { defaultValue: [] }
  );
  /** The stores to choose from. */
  readonly stores = computed(() =>
    this.everyStore()
      ? this.all.value().map(x => ({ id: x.storeId, name: x.storeName }))
      : this.mine.all()
  );

  sales = (query: Signal<Query | undefined>) => this.load<SalesReport>('sales/summary', query);
  stock = (query: Signal<Query | undefined>) => this.load<StockReport>('stock/summary', query);
  /** With every row, for a file. */
  allOf = <T>(report: 'sales' | 'stock', query: Query) =>
    firstValueFrom(
      this.http.get<T>(`${API}/${report}/summary`, { params: { ...given(query), all: true } })
    );

  private load = <T>(path: string, query: Signal<Query | undefined>) =>
    httpResource<T>(() => {
      const params = query();
      return (
        params && {
          url: `${API}/${path}`,
          params: given(params),
          context: new HttpContext().set(SHOWS_OWN_ERROR, true),
        }
      );
    });
}
