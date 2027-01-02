import {
  givenPercent,
  linesOf,
  pack,
  pricedLoose,
  reduced,
  savings,
  settle,
  spread,
  sumsOf,
} from './money';
import { CartGoods, CartLoose } from './pos.models';

const shirt = { productCode: '1', price: 90 };
const book = { productCode: '2', price: 33.33 };

describe('money at the till', () => {
  it('puts the pieces of one product on one line', () => {
    expect(linesOf([shirt, book, shirt]).map(x => [x.pieces.length, x.total])).toEqual([
      [2, 180],
      [1, 33.33],
    ]);
  });

  it('keeps goods with a shared label on a line of their own', () => {
    const salt = { productCode: '3', price: 20, scanBy: 1 };
    const cart = [
      { ...salt, code: 'B-1', quantity: 3 },
      { ...salt, code: 'B-2', quantity: 1 },
    ];
    expect(linesOf(cart).map(x => [x.quantity, x.total])).toEqual([
      [3, 60],
      [1, 20],
    ]);
    expect(sumsOf(cart, 0, 0, 5)).toMatchObject({ subtotal: 80, total: 84 });
  });

  it('adds parts of packs, which no discount of a product reaches', () => {
    const rice = { productCode: '4', price: 1500, loose: { unit: 'kg', price: 62.5 } };
    const loose = pricedLoose([{ goods: rice, amount: 1.25 }] as CartLoose[]);
    const off = { 4: { value: 50, isPercent: true } };
    expect(reduced(loose, off)[0].before).toBeNull();
    expect(sumsOf([shirt, ...loose], 0, 0, 0).total).toBe(168.13);
  });

  it('counts what the seller gives as the API does', () => {
    const goods = [
      { ...shirt, code: '1', quantity: 2 },
      { ...shirt, productCode: '2', code: '2', quantity: 1 },
    ] as CartGoods[];
    const off = { 1: { value: 10, isPercent: false } };
    expect(reduced(goods, off).map(x => [x.price, x.before])).toEqual([
      [80, 90],
      [90, null],
    ]);
    // 10 of 90 on one product, 20 of 270 on all
    expect(givenPercent(goods, off, null)).toBe(11.11);
    // and 25 of the 250 that are left
    expect(givenPercent(goods, off, { value: 10, isPercent: true })).toBe(16.67);
    expect(givenPercent([], off, null)).toBe(0);
  });

  it('packs combos out of the goods', () => {
    const goods = [
      { ...shirt, productCode: 'a', code: 'a1', quantity: 1 },
      { ...shirt, productCode: 'a', code: 'a2', quantity: 1 },
      { ...shirt, productCode: 'b', code: 'b', quantity: 5 },
    ] as CartGoods[];
    const parts = [
      { productCode: 'a', quantity: 1 },
      { productCode: 'b', quantity: 2 },
    ];
    const offer = { code: 'c', name: 'Set', price: 200, parts };
    expect(savings(goods, [offer])).toEqual([{ combo: offer, saved: 70 }]);
    expect(savings(goods.slice(2), [offer])).toEqual([]);
    const one = pack(goods, [offer], { c: 1 });
    expect(one.left.map(x => [x.code, x.quantity])).toEqual([
      ['a2', 1],
      ['b', 3],
    ]);
    // Three do not fit
    expect(pack(goods, [offer], { c: 3 }).combos[0].quantity).toBe(2);
    expect(sumsOf([...one.left, ...one.combos], 0, 0, 0).subtotal).toBe(200 + 4 * 90);
  });

  it('takes coupon and credit off before the VAT', () => {
    const sums = sumsOf([shirt, shirt], 30, 50, 5);
    expect(sums).toEqual({ subtotal: 180, discount: 30, creditUsed: 50, vat: 5, total: 105 });
  });

  it('never goes below zero', () => {
    expect(sumsOf([shirt], 200, 50, 5)).toMatchObject({ discount: 90, creditUsed: 0, total: 0 });
  });

  it('gives change for cash only', () => {
    const cash = { type: 'Cash', amount: 100, reference: null };
    expect(settle(90, [cash])).toEqual({ left: 0, change: 10, tooMuch: false });
    expect(settle(90, [{ ...cash, type: 'bKash' }]).tooMuch).toBe(true);
    expect(settle(190, [cash]).left).toBe(90);
  });

  it('spreads a refund over the payments', () => {
    const payments = [
      { id: 1, canRefund: 100 },
      { id: 2, canRefund: 80 },
    ];
    expect([...spread(120, payments)]).toEqual([
      [1, 100],
      [2, 20],
    ]);
  });
});
