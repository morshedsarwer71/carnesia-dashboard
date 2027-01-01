import { CASH, CartGoods, Off, Payment } from './pos.models';

export const round = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;

/** A piece of a bill, or goods with one label and how many of them. */
interface Priced {
  productCode: string;
  price: number;
  quantity?: number;
  code?: string;
  scanBy?: number;
}

/**
 * The pieces of one product together, in the order in which they were scanned first. In the cart,
 * goods that share a label have a line of their own, where their quantity can be changed.
 */
export function linesOf<T extends Priced>(pieces: T[]) {
  const lines = new Map<string, T[]>();
  for (const piece of pieces) {
    const key = `${piece.productCode} ${piece.price} ${piece.scanBy ? piece.code : ''}`;
    lines.set(key, [...(lines.get(key) ?? []), piece]);
  }
  return [...lines].map(([key, all]) => {
    const quantity = all.reduce((sum, x) => sum + (x.quantity ?? 1), 0);
    return { key, first: all[0], pieces: all, quantity, total: round(quantity * all[0].price) };
  });
}

/** What a discount takes off a price, in taka. */
export const offOf = (off: Off | null | undefined, price: number) =>
  off ? round(off.isPercent ? (price * off.value) / 100 : off.value) : 0;

export const percentOf = (off: number, price: number) =>
  price > 0 ? round((off / price) * 100) : 0;

/** The goods with their lower prices, and the price before where there is one. */
export const reduced = (goods: CartGoods[], off: Record<string, Off>) =>
  goods.map(x => {
    const price = round(x.price - offOf(off[x.productCode], x.price));
    return { ...x, price, before: price === x.price ? null : x.price };
  });

/**
 * The part of a bill that the seller gives away, in percent, which counts against the limit: the
 * discount of one product or all of them together, whichever is more.
 */
export function givenPercent(goods: CartGoods[], items: Record<string, Off>, bill: Off | null) {
  const before = sumsOf(goods, 0, 0, 0).subtotal;
  const after = sumsOf(reduced(goods, items), 0, 0, 0).subtotal;
  const onOne = goods.map(x => percentOf(offOf(items[x.productCode], x.price), x.price));
  return Math.max(0, ...onOne, percentOf(before - after + offOf(bill, after), before));
}

/** Worked out as the API does it, which refuses a bill when its own total differs. */
export function sumsOf(pieces: Priced[], discount: number, credit: number, vatPercent: number) {
  const subtotal = round(linesOf(pieces).reduce((sum, x) => sum + x.total, 0));
  const off = Math.min(discount, subtotal);
  const creditUsed = Math.min(credit, round(subtotal - off));
  const beforeVat = subtotal - off - creditUsed;
  const vat = (beforeVat * vatPercent) / 100;
  return { subtotal, discount: off, creditUsed, vat: round(vat), total: round(beforeVat + vat) };
}

/** What is still to pay, or the change, which only cash gives. */
export function settle(total: number, payments: Payment[]) {
  const paid = payments.reduce((sum, x) => sum + x.amount, 0);
  const notCash = payments.filter(x => x.type !== CASH).reduce((sum, x) => sum + x.amount, 0);
  return {
    left: round(Math.max(0, total - paid)),
    change: round(Math.max(0, paid - total)),
    tooMuch: round(notCash) > total,
  };
}

/** Spreads a refund over the payments of the bill, as far as each can give it back. */
export function spread(refund: number, payments: { id: number; canRefund: number }[]) {
  let left = refund;
  return new Map(
    payments.map(({ id, canRefund }) => {
      const amount = round(Math.min(left, canRefund));
      left = round(left - amount);
      return [id, amount] as const;
    })
  );
}
