import { HttpClient, HttpContext, httpResource } from '@angular/common/http';
import { Service, Signal, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { firstValueFrom } from 'rxjs';
import {
  BinFields,
  BinLine,
  Choice,
  CountLine,
  CountedBin,
  CountedBinDetails,
  Delivery,
  DeliveryResult,
  Goods,
  LabelSet,
  MissingPiece,
  NewPurchase,
  NewTransfer,
  OpenPack,
  Piece,
  PieceLine,
  PurchaseLine,
  PurchaseProgress,
  Scan,
  StockLine,
  StockPlace,
  Store,
  TakenGoods,
  TransferItemFields,
  TransferLine,
  TransferProgress,
  TransferSuggestion,
  Vendor,
  VendorFields,
  VendorReturnDetails,
  VendorReturnLine,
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

const ownError = () => new HttpContext().set(SHOWS_OWN_ERROR, true);

@Service()
export class WarehouseApi {
  private readonly http = inject(HttpClient);

  stock = (query: Signal<Query>) => this.list<StockLine>('stock/list', query);
  bins = (query: Signal<Query>) => this.list<BinLine>('bins/list', query);
  purchases = (query: Signal<Query>) => this.list<PurchaseLine>('purchase-orders/list', query);

  stores = () => this.get<Store[]>('stores');
  places = (productCode: string) => this.get<StockPlace[]>(`stock/${productCode}/places`);
  /** With the stock of one store, or of all. */
  findProducts = (text: string, storeId: number | null = null) =>
    this.get<StockLine[]>('stock/list', { text, storeId, page: 1, pageSize: 12 });

  /** The shelves in use of a store. */
  openBins = (storeId: number) =>
    this.get<BinLine[]>('bins/list', { storeId, active: true, pageSize: 200 });
  /** Those of them that have room. */
  freeBins = async (storeId: number) => {
    const all = await this.openBins(storeId);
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
  changeTerms = (code: string, terms: { type: string; payBy: string | null }) =>
    this.send('put', `purchase-orders/${code}/terms`, terms);
  purchaseRules = () => this.get<{ spreadDiscount: boolean }>('purchase-rules');
  changePurchaseRules = (rules: { spreadDiscount: boolean }) =>
    this.send('put', 'purchase-rules', rules);
  receive = (code: string, delivery: Delivery) =>
    firstValueFrom(
      this.http.post<DeliveryResult>(`${API}/purchase-orders/${code}/deliveries`, delivery)
    );

  /** Gives the ids of the label sets. */
  makeLabels = (
    code: string,
    labels: {
      productCode: string;
      quantity: number;
      expiryDate: string | null;
      lotNumber: string | null;
    }[]
  ) => firstValueFrom(this.http.post<number[]>(`${API}/purchase-orders/${code}/labels`, labels));
  labelsOf = (code: string) => this.get<LabelSet[]>(`purchase-orders/${code}/labels`);
  /** New labels for what lies on the shelves of the user's store. */
  labelsOfStock = (productCode: string) => this.get<LabelSet[]>(`stock/${productCode}/labels`);
  labelSet = (id: number) => this.get<LabelSet>(`label-profiles/${id}/labels`);

  putAway = (code: string, binId: number, productCode: string, quantity: number) =>
    this.send('post', `purchase-orders/${code}/put-away`, { binId, productCode, quantity });

  pieces = (query: Signal<Query>) => this.list<PieceLine>('pieces/list', query);
  /** Every row of that list, for a file, up to a number that a browser can still handle. */
  allPieces = async (query: Query, most = 20_000) => {
    const rows: PieceLine[] = [];
    for (let page = 1; rows.length < most; page++) {
      const next = await this.get<PieceLine[]>('pieces/list', { ...query, page, pageSize: 200 });
      rows.push(...next);
      if (next.length < 200) break;
    }
    return rows;
  };

  /** Products by their SKU, such as from a spreadsheet, with the stock of one store or of all. */
  bySku = (skus: string[], storeId: number | null = null) =>
    firstValueFrom(
      this.http.post<StockLine[]>(`${API}/stock/by-sku`, skus, { params: given({ storeId }) })
    );

  suggestions = (fromStoreId: number, toStoreId: number, days: number) =>
    this.get<TransferSuggestion[]>('transfers/suggestions', { fromStoreId, toStoreId, days });
  transfers = (query: Signal<Query>) => this.list<TransferLine>('transfers/list', query);
  transfer = (code: string) => this.get<TransferProgress>(`transfers/${code}/progress`);
  /** Gives the code of the new transfer. */
  addTransfer = (transfer: NewTransfer) => this.send('post', 'transfers/new', transfer);
  changeTransfer = (code: string, items: TransferItemFields[]) =>
    this.send('put', `transfers/${code}/items`, items);
  cancelTransfer = (code: string) => this.send('post', `transfers/${code}/cancel`);
  startPicking = (code: string) => this.send('post', `transfers/${code}/picking`);
  stopPicking = (code: string) => this.send('delete', `transfers/${code}/picking`);
  putBack = (code: string, uid: string) =>
    this.send('delete', `transfers/${code}/picking/${encodeURIComponent(uid)}`);
  sendTransfer = (code: string) => this.send('post', `transfers/${code}/send`);
  finishReceiving = (code: string) => this.send('post', `transfers/${code}/arrivals/finish`);
  /** All pieces that are on the way, without scanning each. */
  receiveAll = (code: string, binId: number) =>
    this.send('post', `transfers/${code}/arrivals`, { binId });

  // Whoever scans looks at the scan box, so these show their errors there.
  pick = (code: string, scan: Scan) =>
    this.scan<TakenGoods>(`transfers/${code}/picking/pieces`, scan);
  receiveScanned = (code: string, scan: Scan, binId: number) =>
    this.scan<number>(`transfers/${code}/arrivals`, { ...scan, binId });
  /** Gives how many were lost before and are stock again. */
  countScanned = (code: string, binId: number, scan: Scan) =>
    this.scan<number>(`stock-counts/${code}/shelves/${binId}/pieces`, scan);
  /** What a label names: one piece, or goods that share it. */
  look = (code: string) =>
    firstValueFrom(
      this.http.get<{ piece: Piece | null; goods: Goods | null }>(`${API}/scans`, {
        params: { code },
        context: ownError(),
      })
    );

  changeExpiry = (lotId: number, expDate: string | null) =>
    this.send('put', `label-profiles/${lotId}`, { expDate });

  /** Puts pieces on a shelf: those that had none, or those from another shelf. */
  shelve = (how: 'put-away' | 'move', scan: Scan & { binId: number; fromBinId?: number | null }) =>
    this.send('post', `scans/${how}`, scan);

  openPacks = (query: Signal<Query>) => this.list<OpenPack>('open-packs/list', query);
  correctPack = (id: number, values: { left: number; note: string }) =>
    this.send('put', `open-packs/${id}`, values);

  counts = (query: Signal<Query>) => this.list<CountLine>('stock-counts/list', query);
  count = (code: string) => this.get<CountLine>(`stock-counts/${code}/summary`);
  /** Gives the code of the new count. */
  addCount = (storeId: number) => this.send('post', 'stock-counts/new', { storeId });
  closeCount = (code: string) => this.send('post', `stock-counts/${code}/finish`);
  countedBins = (code: Signal<string>, query: Signal<Query>) =>
    this.list<CountedBin>(() => `stock-counts/${code()}/shelves`, query);
  countedBin = (code: string, binId: number) =>
    this.get<CountedBinDetails>(`stock-counts/${code}/shelves/${binId}`);
  finishBin = (code: string, binId: number, missing: number) =>
    this.send('post', `stock-counts/${code}/shelves/${binId}/finish`, { missing });
  missing = (code: string) =>
    this.get<MissingPiece[]>(`stock-counts/${code}/missing`, { pageSize: 200 });

  vendorReturns = (query: Signal<Query>) =>
    this.list<VendorReturnLine>('vendor-returns/list', query);
  vendorReturn = (code: string) => this.get<VendorReturnDetails>(`vendor-returns/${code}`);
  returnVendors = () => this.get<Choice[]>('vendor-returns/vendors');
  /** Gives the code of the new return. */
  addVendorReturn = (vendorId: number, reason: string) =>
    this.send('post', 'vendor-returns/new', { vendorId, reason });
  returnScanned = (code: string, scan: Scan) =>
    this.scan<TakenGoods>(`vendor-returns/${code}/pieces`, scan);
  keepPiece = (code: string, uid: string) =>
    this.send('delete', `vendor-returns/${code}/pieces/${encodeURIComponent(uid)}`);
  handOver = (code: string) => this.send('post', `vendor-returns/${code}/handover`);
  cancelVendorReturn = (code: string) => this.send('post', `vendor-returns/${code}/cancellation`);

  vendors = () => this.get<Vendor[]>('vendors');
  addVendor = (vendor: VendorFields) => this.send('post', 'vendors', vendor);
  changeVendor = (id: number, vendor: VendorFields) => this.send('put', `vendors/${id}`, vendor);

  /** Call it where a component is created. It loads again whenever the query changes. */
  private list<T>(path: string | (() => string), query: Signal<Query>) {
    return httpResource<T[]>(() => ({
      url: `${API}/${typeof path === 'string' ? path : path()}`,
      params: given(query()),
      context: ownError(),
    }));
  }

  private get = <T>(path: string, query: Query = {}) =>
    firstValueFrom(this.http.get<T>(`${API}/${path}`, { params: given(query) }));

  private send = (method: 'post' | 'put' | 'delete', path: string, body: unknown = null) =>
    firstValueFrom(this.http.request(method, `${API}/${path}`, { body, responseType: 'text' }));

  private scan = <T>(path: string, body: unknown) =>
    firstValueFrom(this.http.post<T>(`${API}/${path}`, body, { context: ownError() }));
}
