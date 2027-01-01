import { OrderDetails } from '../orders.models';
import { Line, contentsOf, isWrong, linesOf, mobileOf } from './order-lines';

const shirt: Line = {
  productId: 7,
  productCode: '1000007',
  productName: 'Shirt',
  sku: 'S-7',
  stock: 3,
  price: 500,
  quantity: 2,
};
const combo: Line = { ...shirt, productId: null, productCode: 'c-1', stock: null };

it('reads a phone number as the API does', () => {
  expect(mobileOf('+880 1712-345678')).toBe('01712345678');
  expect(mobileOf('01712345678')).toBe('01712345678');
  expect(mobileOf('0171234567')).toBeNull();
  expect(mobileOf('02-9123456')).toBeNull();
});

it('refuses no pieces, parts of a piece and more than the stock', () => {
  expect([2, 3, 4, 0, 1.5, null].map(quantity => isWrong({ ...shirt, quantity }))).toEqual([
    false,
    false,
    true,
    true,
    true,
    true,
  ]);
  expect(isWrong({ ...combo, quantity: 50 })).toBe(false);
});

it('sends products by id and combos by code', () => {
  expect(contentsOf([shirt, combo], ' EID ')).toEqual({
    items: [{ productId: 7, quantity: 2 }],
    combos: [{ comboCode: 'c-1', quantity: 2 }],
    coupon: 'EID',
  });
  expect(contentsOf([], ' ').coupon).toBeNull();
});

it('gives back the same contents for an order that was not changed', () => {
  const order = {
    items: [{ ...shirt, imageUrl: null, packed: 0, returned: 0 }],
    combos: [{ comboCode: 'c-1', name: 'Set', price: 900, quantity: 1, products: [] }],
  } as unknown as OrderDetails;
  expect(contentsOf(linesOf(order), '')).toEqual({
    items: [{ productId: 7, quantity: 2 }],
    combos: [{ comboCode: 'c-1', quantity: 1 }],
    coupon: null,
  });
});
