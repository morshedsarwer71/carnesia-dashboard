export interface StockLine {
  productId: number;
  productCode: string;
  productName: string;
  sku: string;
  imageUrl: string | null;
  mrp: number;
  stock: number;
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
}

export interface Choice {
  id: number;
  name: string;
}

export interface NewPurchase {
  createPODTO: {
    poType: string;
    receiveDate: string;
    vendorId: number;
    poRcvStoreId: number;
    description: string;
  };
  poProductDTOs: { productCode: string; quantity: number; liftingPrice: number }[];
}

export interface Delivery {
  items: { productCode: string; good: number; damaged: number }[];
  nothingMoreComes: boolean;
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
  /** The numbers of the pieces that are picked and have not arrived. */
  onTheWay: string[];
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
  poCode: string;
  statusId: number | null;
  binName: string | null;
  storeName: string | null;
  needsShelf: boolean;
  canMove: boolean;
  yourStoreId: number | null;
  history: PieceStep[];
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
    productCode: string;
    productName: string;
    sku: string;
    poCode: string;
    price: number;
    isDamaged: boolean;
  }[];
}
