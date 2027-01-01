import { isWhole } from '../../warehouse/purchases/quantities';
import { Contents, OrderDetails, Sellable } from '../orders.models';

/** A product or a combo in an order that is being written. */
export interface Line extends Sellable {
  quantity: number | null;
}

/** Nothing typed, none at all, or more than there is. */
export const isWrong = ({ quantity, stock }: Line) =>
  !isWhole(quantity) || quantity === 0 || (stock !== null && quantity > stock);

/** "+880 1712-345678" becomes "01712345678", as the API keeps it. Null when it is no mobile number. */
export const mobileOf = (text: string) =>
  /^(?:\+?88)?(01\d{9})$/.exec(text.replace(/[\s()-]/g, ''))?.[1] ?? null;

export const contentsOf = (lines: Line[], coupon: string): Contents => ({
  items: lines
    .filter(x => x.productId !== null)
    .map(x => ({ productId: x.productId!, quantity: x.quantity! })),
  combos: lines
    .filter(x => x.productId === null)
    .map(x => ({ comboCode: x.productCode, quantity: x.quantity! })),
  coupon: coupon.trim() || null,
});

/** What the order holds now. Its stock is not looked up, so the API checks that when saving. */
export const linesOf = ({ items, combos }: OrderDetails): Line[] => [
  ...items.map(x => ({
    productId: x.productId,
    productCode: x.productCode,
    productName: x.productName,
    sku: x.sku,
    stock: null,
    price: x.price,
    quantity: x.quantity,
  })),
  ...combos.map(x => ({
    productId: null,
    productCode: x.comboCode,
    productName: x.name,
    sku: '',
    stock: null,
    price: x.price,
    quantity: x.quantity,
  })),
];
