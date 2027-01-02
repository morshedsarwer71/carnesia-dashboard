import { ScanBy } from '@shared/labels';

/** What was scanned, and how many pieces with that label. */
export interface Scan {
  code: string;
  quantity: number;
}

/** What a scan took, and the shelves it came from, such as "A-1 (2), B-3 (1)". */
export interface TakenGoods {
  productName: string;
  quantity: number;
  shelves: string;
}

export interface StockLine {
  productId: number;
  productCode: string;
  productName: string;
  sku: string;
  imageUrl: string | null;
  mrp: number;
  stock: number;
  scanBy: ScanBy;
}

export interface StockPlace {
  storeId: number;
  storeName: string;
  stock: number;
  bins: { binId: number; binName: string; stock: number }[];
}

export interface BinLine {
  id: number;
  binName: string;
  storeId: number;
  storeName: string;
  capacity: number;
  currentStock: number;
  isActive: boolean;
}

/** What can be changed of a shelf. The numbers say where it stands. */
export interface BinFields {
  binName: string;
  capacity: number;
  floor: number;
  room: number;
  column: number;
  rack: number;
  shelf: number;
  bin: number;
}

export interface Store {
  storeId: number;
  storeName: string;
}

export enum PurchaseStatus {
  Waiting = 1,
  Cancelled = 2,
  Approved = 5,
  Received = 6,
  PartlyReceived = 7,
}

/** As `PurchaseTypes` of the API. */
export const PURCHASE_TYPES = ['Cash', 'Credit', 'Consignment'];

export interface PurchaseLine {
  poCode: string;
  orderDate: string;
  statusId: PurchaseStatus;
  vendorName: string;
  storeName: string;
  orderedQty: number;
  receivedQty: number;
  amount: number;
}

export interface PurchaseProgress extends PurchaseLine {
  storeId: number;
  expectedDate: string;
  poType: string;
  /** For credit, when a day was agreed. */
  payBy: string | null;
  /** What came, less the discounts. */
  receivedAmount: number;
  discount: number;
  note: string | null;
  createdBy: string | null;
  approvedBy: string | null;
  items: PurchaseItem[];
}

export interface PurchaseItem {
  productCode: string;
  productName: string;
  sku: string;
  price: number;
  ordered: number;
  good: number;
  damaged: number;
  labelled: number;
  putAway: number;
  scanBy: ScanBy;
}

export interface Choice {
  id: number;
  name: string;
}

export interface NewPurchase {
  createPODTO: {
    poType: string;
    payBy: string | null;
    receiveDate: string;
    vendorId: number;
    poRcvStoreId: number;
    description: string;
  };
  poProductDTOs: { productCode: string; quantity: number; liftingPrice: number }[];
}

export interface Delivery {
  items: {
    productCode: string;
    good: number;
    damaged: number;
    /** Only where the goods go to the shelf at once. */
    expiryDate?: string | null;
    lotNumber?: string | null;
  }[];
  nothingMoreComes: boolean;
  /** What the vendor takes off the whole. */
  discount: { isPercent: boolean; value: number } | null;
}

export interface DeliveryResult {
  /** Pieces that already lie on the shelf, where no one has to put them away. */
  shelved: number;
  binName: string | null;
  labelSets: number[];
}

/** One print run of labels: pieces of one product. */
export interface LabelSet {
  productCode: string;
  sku: string;
  mrp: number;
  expDate: string | null;
  vendor: string;
  addressOne: string;
  addressTwo: string | null;
  /** The SKU or the number of the batch. Null when each label has a number of its own. */
  code: string | null;
  lotNumber: string | null;
  /** The shelf where the pieces lie, for new labels on old stock. */
  shelf: string | null;
  uid: { uidCode: string }[];
}

export interface VendorFields {
  name: string;
  initial: string;
  owner: string;
  managerName: string;
  phoneNumber: string;
  bankAccountDetails: string;
  importer: string;
  addressOne: string;
  addressTwo: string | null;
}

export interface Vendor extends VendorFields {
  vendorId: number;
}

export enum TransferStatus {
  Received = 6,
  PartlyReceived = 7,
  Picking = 9,
  Open = 10,
  Cancelled = 15,
  OnTheWay = 24,
}

export interface TransferLine {
  code: string;
  createdAt: string;
  statusId: TransferStatus;
  fromStoreId: number;
  fromStore: string;
  toStoreId: number;
  toStore: string;
  quantity: number;
  picked: number;
  received: number;
}

export interface TransferProgress extends TransferLine {
  reason: string | null;
  createdBy: string | null;
  /** The user works in the store that sends, or in the one that receives. */
  youSend: boolean;
  youReceive: boolean;
  items: TransferItem[];
}

export interface TransferItem {
  productCode: string;
  productName: string;
  sku: string;
  quantity: number;
  picked: number;
  received: number;
  bins: { binId: number; binName: string; stock: number }[];
  /** The pieces that are picked and have not arrived. */
  onTheWay: { uid: string; label: string }[];
}

export interface TransferItemFields {
  productCode: string;
  quantity: number;
}

export interface NewTransfer {
  fromStoreId: number;
  toStoreId: number;
  reason: string;
  items: TransferItemFields[];
}

/** One labelled piece. */
export interface Piece {
  uid: string;
  productName: string;
  sku: string;
  imageUrl: string | null;
  mrp: number;
  expiryDate: string | null;
  lotId: number;
  poCode: string;
  statusId: number | null;
  binName: string | null;
  storeName: string | null;
  needsShelf: boolean;
  canMove: boolean;
  yourStoreId: number | null;
  history: PieceStep[];
}

/** Goods that share one label, in the store of the user. */
export interface Goods {
  code: string;
  scanBy: ScanBy;
  productName: string;
  sku: string;
  imageUrl: string | null;
  mrp: number;
  expiryDate: string | null;
  /** Only for a batch. */
  lotId: number | null;
  lotNumber: string | null;
  poCode: string | null;
  /** Pieces that are on no shelf yet. */
  waiting: number;
  shelves: { binId: number; binName: string; stock: number }[];
  yourStoreId: number | null;
}

export interface PieceStep {
  at: string;
  statusId: number;
  by: string | null;
  binName: string | null;
  storeName: string | null;
  orderCode: string | null;
  transferCode: string | null;
}

export enum CountStatus {
  Open = 10,
  Closed = 30,
}

export interface CountLine {
  code: string;
  statusId: CountStatus;
  storeId: number;
  storeName: string;
  createdAt: string;
  createdBy: string;
  closedAt: string | null;
  binsCounted: number;
  expected: number;
  missing: number;
}

export interface CountedBin {
  binId: number;
  binName: string;
  isDone: boolean;
  expected: number;
  found: number;
}

export interface CountedBinDetails extends CountedBin {
  products: {
    productCode: string;
    productName: string;
    sku: string;
    expected: number;
    found: number;
  }[];
}

export interface MissingPiece {
  uid: string;
  label: string;
  productName: string;
  sku: string;
  binName: string;
  mrp: number;
}

export enum VendorReturnStatus {
  Open = 10,
  Cancelled = 21,
  HandedOver = 22,
}

export interface VendorReturnLine {
  code: string;
  createdAt: string;
  statusId: VendorReturnStatus;
  vendorId: number;
  vendorName: string;
  pieces: number;
  amount: number;
}

export interface VendorReturnDetails extends VendorReturnLine {
  vendorPhone: string;
  storeName: string;
  reason: string | null;
  createdBy: string | null;
  closedBy: string | null;
  closedAt: string | null;
  /** It is open and its pieces lie in the store of this user. */
  canChange: boolean;
  items: {
    uid: string;
    label: string;
    productCode: string;
    productName: string;
    sku: string;
    poCode: string;
    price: number;
    isDamaged: boolean;
  }[];
}

/** One UID in the list of all. */
export interface PieceLine {
  id: number;
  uid: string;
  productName: string;
  sku: string;
  poCode: string;
  expiryDate: string | null;
  madeAt: string;
  /** Null: never on a shelf. */
  statusId: number | null;
  changedAt: string | null;
  changedBy: string | null;
  binName: string | null;
  storeName: string;
  orderCode: string | null;
  /** Null for those who may not see purchases. */
  cost: number | null;
}

/** What a store sold lately and will run out of. */
export interface TransferSuggestion {
  productCode: string;
  productName: string;
  sku: string;
  stock: number;
  stockThere: number;
  sold: number;
  quantity: number;
}

/** A pack that was opened at the till to sell parts of it. */
export interface OpenPack {
  id: number;
  uid: string;
  productName: string;
  sku: string;
  unit: string | null;
  /** How many were in it. */
  size: number;
  left: number;
  expiryDate: string | null;
  openedAt: string;
  note: string | null;
}
