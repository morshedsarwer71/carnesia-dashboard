export type ParcelStep =
  | 'reading'
  | 'draft'
  | 'booking'
  | 'unknown'
  | 'incomplete'
  | 'booked'
  | 'on-the-way'
  | 'problem'
  | 'delivered'
  | 'partly-delivered'
  | 'returned'
  | 'cancelled'
  | 'lost';

/** What a person can set by hand, once the courier has the parcel. */
export const BY_HAND: ParcelStep[] = [
  'booked',
  'on-the-way',
  'problem',
  'delivered',
  'partly-delivered',
  'returned',
  'cancelled',
  'lost',
];

/** The steps as the list shows them together. */
export const GROUPS = {
  todo: ['reading', 'draft', 'unknown', 'incomplete'],
  out: ['booking', 'booked', 'on-the-way', 'problem'],
  delivered: ['delivered', 'partly-delivered'],
  returned: ['returned', 'lost', 'cancelled'],
  all: [],
} satisfies Record<string, ParcelStep[]>;
export type Group = keyof typeof GROUPS;
export const GROUP_NAMES = Object.keys(GROUPS) as Group[];

export const countOf = (group: Group, steps: Record<string, number>) => {
  const wanted: string[] = GROUPS[group];
  return Object.entries(steps)
    .filter(([step]) => group === 'all' || wanted.includes(step))
    .reduce((sum, [, count]) => sum + count, 0);
};

const COLOURS: Partial<Record<ParcelStep, string>> = {
  'draft': '--c2',
  'unknown': '--c3',
  'incomplete': '--c3',
  'problem': '--c3',
  'delivered': '--c4',
  'partly-delivered': '--c4',
  'returned': '--c3',
  'lost': '--c3',
  'cancelled': '--mut',
};
export const colourOf = (step: ParcelStep) => `var(${COLOURS[step] ?? '--c1'})`;

export interface Doubt {
  field: 'phone' | 'cod' | 'address';
  reason: 'differs' | 'read-once' | 'photos-differ' | 'not-in-text' | 'zero';
  /** The versions that were read. */
  seen: string[];
}

interface Basics {
  id: number;
  /** The order number of this panel. */
  number: string;
  storeId: number;
  status: ParcelStep;
  source: 'photo' | 'text' | 'typed' | 'order';
  name: string;
  phoneNumber: string;
  address: string;
  toCollect: number | null;
  orderNumber: string | null;
  courier: string | null;
  consignmentId: string | null;
  courierStatus: string | null;
  problem: string | null;
  doubts: Doubt[];
  collected: number | null;
  invoiceId: number | null;
  createdAt: string;
  bookedAt: string | null;
  newsAt: string | null;
  receivedBackAt: string | null;
}

export interface ParcelLine extends Basics {
  charges: number;
}

export interface Parcel extends Basics {
  secondPhone: string | null;
  amountSource: string | null;
  note: string | null;
  product: string | null;
  /** The order that it was made from. */
  shopOrder: string | null;
  quantity: number;
  weight: number;
  collectedAssumed: boolean;
  deliveryCharge: number;
  codCharge: number;
  returnCharge: number;
  otherCharge: number;
}

export interface ParcelDetails {
  parcel: Parcel;
  readings: { id: number; photo: boolean; text: string | null; isRead: boolean; at: string }[];
  events: { id: number; at: string; status: ParcelStep; text: string | null; by: string }[];
}

export interface ParcelForm {
  name: string;
  phoneNumber: string;
  secondPhone: string | null;
  address: string;
  toCollect: number | null;
  note: string | null;
  product: string | null;
  orderNumber: string | null;
  quantity: number;
  weight: number | null;
}

export interface ParcelSummary {
  steps: Record<string, number>;
  silent: number;
  backAtCourier: number;
  readToday: number;
  readsPerDay: number;
}

export interface Booked {
  id: number;
  result: 'booked' | 'incomplete' | 'refused' | 'unknown' | 'twice';
  consignmentId: string | null;
  message: string | null;
  /** An order that waits in the panel, of the same customer. */
  order: string | null;
  twins: { id: number; name: string; toCollect: number | null; consignmentId: string | null }[];
}

export interface Label {
  id: number;
  number: string;
  courier: string;
  consignmentId: string;
  storeName: string | null;
  name: string;
  phoneNumber: string;
  secondPhone: string | null;
  address: string;
  toCollect: number;
  orderNumber: string | null;
  product: string | null;
  note: string | null;
  quantity: number;
  weight: number;
  bookedAt: string;
}

export interface MoneySummary {
  delivered: number;
  returned: number;
  collected: number;
  charges: number;
  unbilledParcels: number;
  unbilled: number;
  awaited: number;
  received: number;
  short: number;
}

/** A bill of the courier: the cash that he collected less his charges. */
export interface Invoice {
  id: number;
  courier: string;
  number: string;
  issuedAt: string;
  parcels: number;
  collected: number;
  charges: number;
  expected: number;
  stated: number | null;
  received: number | null;
  receivedAt: string | null;
  paymentReference: string | null;
  gap: number | null;
}

/** One order on a bill. One without a parcel was ordered elsewhere, or is on another bill. */
export interface InvoiceLine {
  parcelId: number | null;
  number: string | null;
  orderNumber: string | null;
  consignmentId: string;
  name: string | null;
  phoneNumber: string | null;
  status: ParcelStep | null;
  onOther: boolean;
  collected: number;
  charges: number;
  net: number;
}

export interface BillLine {
  consignmentId: string;
  collected?: number;
  deliveryCharge?: number;
  codCharge?: number;
  returnCharge?: number;
  otherCharge?: number;
}

/** What to copy from the courier's own panel. */
export type CourierKey = 'refreshToken' | 'clientId' | 'secret' | 'context';

/** The latest parcel of an order. */
export interface OrderParcel {
  code: string;
  id: number;
  status: ParcelStep;
  courier: string | null;
  consignmentId: string | null;
  problem: string | null;
}

export interface CourierState {
  key: string;
  name: string;
  needs: CourierKey[];
  /** Each of our stores has to choose a place where parcels are fetched. */
  hasStores: boolean;
  connected: boolean;
  loggedOut: boolean;
  defaultWeight: number;
  hookPath: string | null;
  stores: { storeId: number; courierStoreId: string; name: string }[];
}

export interface CourierStore {
  id: string;
  name: string;
  address: string | null;
  isActive: boolean;
}
