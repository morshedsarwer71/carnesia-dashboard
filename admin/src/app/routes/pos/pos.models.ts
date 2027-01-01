import { ScanBy } from '@shared/labels';

export const CASH = 'Cash';

export interface Place {
  storeId: number;
  storeName: string;
  /** 0 when this store charges no VAT. */
  vatPercent: number;
  paymentTypes: string[];
}

/** What a scanned label costs. */
export interface GoodsOnSale {
  /** What the label says. */
  code: string;
  scanBy: ScanBy;
  /** How many with this label can be sold here. */
  available: number;
  productCode: string;
  name: string;
  sku: string;
  imageUrl: string | null;
  mrp: number;
  price: number;
}

/** Goods on the bill. */
export interface CartGoods extends GoodsOnSale {
  quantity: number;
}

export interface CounterCustomer {
  name: string;
  phone: string;
  /** What the shop owes this customer. */
  credit: number;
}

export interface Payment {
  type: string;
  amount: number;
  reference: string | null;
}

export interface NewBill {
  customerPhone: string | null;
  customerName: string | null;
  goods: { code: string; quantity: number }[];
  coupon: string | null;
  credit: number;
  agreedTotal: number;
  payments: Payment[];
}

export enum BillStatus {
  Returned = 16,
  Sold = 23,
  PartlyReturned = 25,
}

export interface BillLine {
  code: string;
  soldAt: string;
  statusId: BillStatus;
  customerName: string | null;
  customerPhone: string | null;
  pieces: number;
  total: number;
  refunded: number;
  soldBy: string | null;
}

export interface BillPiece {
  uid: string;
  /** What is printed on the piece. */
  label: string;
  productCode: string;
  name: string;
  sku: string;
  price: number;
  /** What the customer gets back for it. */
  refundValue: number;
  isReturned: boolean;
  isCombo: boolean;
}

export interface BillPayment {
  id: number;
  type: string;
  reference: string | null;
  amount: number;
  refunded: number;
  canRefund: number;
}

export interface Bill extends BillLine {
  storeName: string;
  storeAddress: string;
  storePhone: string;
  vatNumber: string | null;
  discount: number;
  couponCode: string | null;
  creditUsed: number;
  vatPercent: number;
  vatAmount: number;
  change: number;
  comment: string | null;
  items: BillPiece[];
  combos: { name: string; price: number; quantity: number }[];
  payments: BillPayment[];
}

export interface Refund {
  paymentId: number;
  amount: number;
}
