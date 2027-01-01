export const CASH = 'Cash';

export interface Place {
  storeId: number;
  storeName: string;
  /** 0 when this store charges no VAT. */
  vatPercent: number;
  paymentTypes: string[];
}

export interface PieceOnSale {
  uid: string;
  productCode: string;
  name: string;
  sku: string;
  imageUrl: string | null;
  mrp: number;
  price: number;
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
  pieces: string[];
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
