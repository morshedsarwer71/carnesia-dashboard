export interface PosRules {
  itemDiscount: boolean;
  billDiscount: boolean;
  /** In percent, without asking anybody. */
  discountLimit: number;
  /** In percent, with an approval. */
  discountCeiling: number;
  /** User ids. */
  noDiscount: string[];
  approvers: string[];
  blocksExpired: boolean;
  /** Null: goods come back at any time. */
  returnDays: number | null;
  creditSale: boolean;
  /** In taka: what one customer may owe. */
  creditLimit: number;
  /** Parts of a pack may be sold, where the product allows it. */
  looseSale: boolean;
  exchange: boolean;
  /** Null: at any time. */
  exchangeDays: number | null;
  /** Goods come back only for other goods. */
  noMoneyBack: boolean;
  /** The bill shows the warranty, and the till asks for serial numbers. */
  warranty: boolean;
}
