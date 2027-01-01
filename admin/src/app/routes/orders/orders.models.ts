import { Pickable } from '@shared/product-picker';

/** The states that the API gives an order. */
export enum OrderStatus {
  Cancelled = 15,
  Returned = 16,
  Delivered = 23,
  PartlyReturned = 25,
  Waiting = 26,
  Packed = 27,
  WithCourier = 28,
  Verified = 29,
}

/** The lists that the orders are divided in, in the order in which an order goes through them. */
export const STEPS = [
  'waiting',
  'hold',
  'verified',
  'packed',
  'courier',
  'delivered',
  'returned',
  'cancelled',
] as const;
export type Step = (typeof STEPS)[number];

/** Where an order can come from. Staff take only the last three. */
export const STAFF_SOURCES = ['Phone', 'FB', 'WhatsApp'] as const;
export const SOURCES = ['Web', 'App', ...STAFF_SOURCES] as const;

/** The text for a source. Old orders can have one that is not in the list. */
export const sourceText = (source: string | null) =>
  SOURCES.some(x => x === source) ? `order.source_${source}` : 'order.status_other';

export interface OrderLine {
  code: string;
  orderedAt: string;
  statusId: OrderStatus;
  onHold: boolean;
  customerName: string;
  phoneNumber: string;
  zone: string;
  source: string | null;
  pieces: number;
  total: number;
  toCollect: number;
}

export interface OrderCount {
  step: Step;
  count: number;
}

export interface OrderItem {
  productId: number;
  productCode: string;
  productName: string;
  sku: string;
  imageUrl: string | null;
  price: number;
  quantity: number;
  packed: number;
  returned: number;
}

export interface OrderCombo {
  comboCode: string;
  name: string;
  price: number;
  quantity: number;
  products: OrderItem[];
}

export interface Address {
  id: number;
  name: string;
  phoneNumber: string;
  street: string;
  zoneId: number;
  zone: string;
  district: string;
}

export interface OrderDetails extends OrderLine {
  holdReason: string | null;
  customerId: string;
  accountPhone: string | null;
  ordersOfCustomer: number;
  failedOrdersOfCustomer: number;
  address: Address;
  instructions: string | null;
  paysOnline: boolean;
  isPaid: boolean;
  isExpress: boolean;
  coupon: string | null;
  subtotal: number;
  discount: number;
  delivery: number;
  returnedAmount: number;
  items: OrderItem[];
  combos: OrderCombo[];
  history: { at: string; statusId: number; by: string | null; details: string | null }[];
  notes: { id: number; at: string; by: string | null; text: string }[];
}

export interface Customer {
  id: string;
  name: string;
  phoneNumber: string | null;
  orders: number;
  failedOrders: number;
  addresses: Address[];
}

export interface Area {
  zoneId: number;
  zone: string;
  districtId: number;
  district: string;
  regularPrice: number;
  regularDays: number;
  expressPrice: number;
  expressDays: number;
}
export type AreaFields = Omit<Area, 'zoneId' | 'district'>;

export interface District {
  districtId: number;
  districtName: string;
}

export interface ProductChoice {
  productId: number;
  productCode: string;
  productName: string;
  sku: string;
  price: number;
  stock: number;
}

export interface ComboChoice {
  comboCode: string;
  name: string;
  code: string;
  price: number;
}

/** A product or a combo, as the search of an order offers them. */
export interface Sellable extends Pickable {
  /** Null: a combo, which has only its code. */
  productId: number | null;
  price: number;
}

export interface Contents {
  items: { productId: number; quantity: number }[];
  combos: { comboCode: string; quantity: number }[];
  coupon: string | null;
}

export interface NewAddress {
  name: string;
  phoneNumber: string;
  street: string;
  zoneId: number;
}

/** Products and the place they go to. One of the two addresses is null. */
export interface OrderChange extends Contents {
  addressId: number | null;
  address: NewAddress | null;
}

export interface NewOrder extends OrderChange {
  customerId: string | null;
  source: string;
  isExpress: boolean;
  instructions: string | null;
  agreedTotal: number;
}

export interface QuoteRequest extends Contents {
  customerId: string | null;
  zoneId: number | null;
  isExpress: boolean;
}

export interface Quote {
  /** Why it cannot be ordered like this. Then the amounts are 0. */
  problem: string | null;
  subtotal: number;
  discount: number;
  offerDiscount: number;
  delivery: number;
  total: number;
}
