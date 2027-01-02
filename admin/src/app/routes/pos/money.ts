import { CASH, CartGoods, CartLoose, ComboOnSale, Off, Payment } from './pos.models';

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

/** Parts of packs for the sums. Under a code of their own, so that no discount of a product reaches them. */
export const pricedLoose = (loose: CartLoose[]) =>
  loose.map(x => ({
    productCode: `loose ${x.goods.productCode}`,
    price: x.goods.loose.price,
    quantity: x.amount,
  }));

/** What a discount takes off a price, in taka. */
export const offOf = (off: Off | null | undefined, price: number) =>
  off ? round(off.isPercent ? (price * off.value) / 100 : off.value) : 0;

export const percentOf = (off: number, price: number) =>
  price > 0 ? round((off / price) * 100) : 0;

/** The goods with their lower prices, and the price before where there is one. */
export const reduced = <T extends Priced>(goods: T[], off: Record<string, Off>) =>
  goods.map(x => {
    const price = round(x.price - offOf(off[x.productCode], x.price));
    return { ...x, price, before: price === x.price ? null : x.price };
  });

/**
 * The part of a bill that the seller gives away, in percent, which counts against the limit: the
 * discount of one product or all of them together, whichever is more.
 */
export function givenPercent(goods: Priced[], items: Record<string, Off>, bill: Off | null) {
  const before = sumsOf(goods, 0, 0, 0).subtotal;
  const after = sumsOf(reduced(goods, items), 0, 0, 0).subtotal;
  const onOne = goods.map(x => percentOf(offOf(items[x.productCode], x.price), x.price));
  return Math.max(0, ...onOne, percentOf(before - after + offOf(bill, after), before));
}

const countOf = (goods: CartGoods[], productCode: string) =>
  goods.reduce((sum, x) => sum + (x.productCode === productCode ? x.quantity : 0), 0);

/** How many of a combo these goods make. */
const fitsOf = (goods: CartGoods[], combo: ComboOnSale) =>
  Math.min(...combo.parts.map(x => Math.floor(countOf(goods, x.productCode) / x.quantity)));

/**
 * Takes the pieces of the chosen combos out of the goods. What is left is sold at its own price. A
 * combo falls away when its pieces are taken off the bill.
 */
export function pack(goods: CartGoods[], offers: ComboOnSale[], chosen: Record<string, number>) {
  let left = goods;
  const combos = [];
  for (const combo of offers) {
    const quantity = Math.min(chosen[combo.code] ?? 0, fitsOf(left, combo));
    if (quantity <= 0) continue;
    const needs = new Map(combo.parts.map(x => [x.productCode, x.quantity * quantity]));
    const pieces: CartGoods[] = [];
    left = left.flatMap(x => {
      const taken = Math.min(x.quantity, needs.get(x.productCode) ?? 0);
      if (!taken) return [x];
      needs.set(x.productCode, needs.get(x.productCode)! - taken);
      pieces.push({ ...x, quantity: taken });
      return taken < x.quantity ? [{ ...x, quantity: x.quantity - taken }] : [];
    });
    // Its own code as the product, so that no discount of a product reaches it
    combos.push({ ...combo, productCode: `combo ${combo.code}`, quantity, pieces });
  }
  return { left, combos };
}

/** The combos that these goods make and that cost less than buying them singly, the best first. */
export const savings = (goods: CartGoods[], offers: ComboOnSale[]) =>
  offers
    .filter(x => fitsOf(goods, x) > 0)
    .map(combo => {
      const priceOf = (code: string) => goods.find(x => x.productCode === code)!.price;
      const single = combo.parts.reduce((sum, x) => sum + x.quantity * priceOf(x.productCode), 0);
      return { combo, saved: round(single - combo.price) };
    })
    .filter(x => x.saved > 0)
    .sort((a, b) => b.saved - a.saved);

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
