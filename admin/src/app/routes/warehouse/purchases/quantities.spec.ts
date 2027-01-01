import { PurchaseItem } from '../warehouse.models';
import { amountOf, isWrong, linesFor, localDay, sumOf } from './quantities';

const item = (change: Partial<PurchaseItem>): PurchaseItem => ({
  productCode: '1',
  productName: 'Soap',
  sku: 'S',
  price: 10,
  ordered: 10,
  good: 0,
  damaged: 0,
  labelled: 0,
  putAway: 0,
  scanBy: 0,
  ...change,
});

it('fills each step in with what is left', () => {
  const items = [item({ good: 6, damaged: 1, labelled: 4, putAway: 4 }), item({ good: 10 })];
  expect(linesFor(items, 'arrival').map(x => x.amount)).toEqual([3]);
  expect(linesFor(items, 'labels').map(x => x.amount)).toEqual([2, 10]);
  expect(linesFor(items, 'shelf')).toEqual([]);
  expect(sumOf(items, 'labels')).toBe(12);
});

it('takes whole numbers up to what is left', () => {
  const [line] = linesFor([item({})], 'arrival');
  expect(isWrong(line)).toBe(false);
  expect(isWrong({ ...line, amount: 9, damaged: 1 })).toBe(false);
  expect(isWrong({ ...line, damaged: 1 })).toBe(true);
  expect(isWrong({ ...line, amount: 1.5 })).toBe(true);
  expect(isWrong({ ...line, amount: amountOf('') })).toBe(true);
  expect(isWrong({ ...line, amount: -1 })).toBe(true);
});

it('writes the day of this time zone', () => {
  expect(localDay(new Date(2027, 0, 5, 1))).toBe('2027-01-05');
});
