import { ScanBy } from '@shared/labels';

export const CASH = 'Cash';

export interface Place {
  storeId: number;
  storeName: string;
  /** 0 when this store charges no VAT. */
  vatPercent: number;
  paymentTypes: string[];
  rules: SellerRules;
}

/** Goods that cost less together. */
export interface ComboOnSale {
  code: string;
  name: string;
  price: number;
  parts: { productCode: string; quantity: number }[];
}

/** What this seller may do. Discounts are in percent. */
export interface SellerRules {
  itemDiscount: boolean;
  billDiscount: boolean;
  /** Without asking anybody. */
  discountLimit: number;
  /** With an approval. */
  discountCeiling: number;
  /** Customers may pay later. */
  creditSale: boolean;
  /** What a new customer may owe, in taka. */
  creditLimit: number;
}

/** An amount in taka or a percentage. */
export interface Off {
  value: number;
  isPercent: boolean;
}

/** A discount up to this percentage that somebody allowed with their password, for one bill. */
export interface Approval {
  id: number;
  percent: number;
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
  /** For goods bought on credit. */
  owes: number;
  /** How much more they may buy on credit. */
  room: number;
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
  /** They take their pieces from the goods. */
  combos: { code: string; quantity: number }[];
  coupon: string | null;
  itemDiscounts: (Off & { productCode: string })[];
  billDiscount: Off | null;
  approvalId: number | null;
  credit: number;
  agreedTotal: number;
  /** What the customer pays later. */
  due: number;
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
  /** What the customer still has to pay. */
  due: number;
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
  /** Pieces with the same number were sold as one combo and come back only together. */
  comboSet: number | null;
}

export interface BillPayment {
  id: number;
  type: string;
  reference: string | null;
  amount: number;
  refunded: number;
  canRefund: number;
  /** Null when it was paid with the sale. */
  paidLaterAt: string | null;
}

export interface Bill extends BillLine {
  storeName: string;
  storeAddress: string;
  storePhone: string;
  vatNumber: string | null;
  /** Off the whole bill. */
  discount: number;
  /** Off single products. Their prices are already without it. */
  itemDiscount: number;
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

export interface DebtorLine {
  customerId: number;
  name: string;
  phone: string | null;
  owes: number;
  bills: number;
  since: string;
}

export interface Debtor {
  customerId: number;
  name: string;
  phone: string | null;
  owes: number;
  limit: number;
  /** Null: as for everybody. */
  ownLimit: number | null;
  bills: {
    code: string;
    soldAt: string;
    storeName: string;
    total: number;
    dueAtSale: number;
    due: number;
  }[];
  payments: {
    id: number;
    paidAt: string;
    amount: number;
    type: string;
    reference: string | null;
    storeName: string;
    receivedBy: string | null;
  }[];
}

export interface Refund {
  paymentId: number;
  amount: number;
}
