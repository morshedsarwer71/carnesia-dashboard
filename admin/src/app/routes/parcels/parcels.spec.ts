import { billLines, netOf } from './bills';
import { courierName, usualCourier } from './couriers';
import { countOf } from './parcels.models';
import { mobile, taka } from './phone';

describe('mobile', () => {
  it('reads a number however it is written, and never repairs one', () => {
    expect(mobile('০১৭১২-৩৪৫৬৭৮')).toBe('01712345678');
    expect(mobile('+880 1712 345678')).toBe('01712345678');
    expect(mobile('0171234567')).toBeNull();
    expect(mobile('017123456789')).toBeNull();
    expect(mobile('01212345678')).toBeNull();
  });
});

describe('taka', () => {
  it('keeps nothing typed apart from 0', () => {
    expect(taka('১,৫০০')).toBe(1500);
    expect(taka('0')).toBe(0);
    expect(taka('')).toBeNull();
    expect(taka('15.5')).toBeNull();
  });
});

describe('billLines', () => {
  it('finds the columns by their names, below other lines', () => {
    const rows = [
      ['Payment bill', ''],
      ['Consignment ID', 'Order Type', 'Collected Amount', 'Delivery Fee', 'COD Fee'],
      ['DT1', 'Delivery', '1,500', '70', '15'],
      ['DT2', 'Return', '0', '70', ''],
      ['', '', '', '', ''],
    ];
    expect(billLines(rows)).toEqual([
      { consignmentId: 'DT1', collected: 1500, deliveryCharge: 70, codCharge: 15 },
      { consignmentId: 'DT2', collected: 0, deliveryCharge: 70 },
    ]);
    expect(billLines([['a', 'b']])).toBeNull();
  });
});

it('takes the money that arrived before what the bill said', () => {
  expect(netOf({ received: null, stated: null, expected: -70 })).toBe(-70);
  expect(netOf({ received: null, stated: 800, expected: 815 })).toBe(800);
  expect(netOf({ received: 815, stated: 800, expected: 815 })).toBe(815);
});

it('counts the steps of a group', () => {
  const steps = { draft: 2, unknown: 1, booked: 5 };
  expect(countOf('todo', steps)).toBe(3);
  expect(countOf('all', steps)).toBe(8);
});

it('offers the courier of last time while it is connected', () => {
  const ready = [{ key: 'pathao' }, { key: 'steadfast' }];
  expect(usualCourier(ready, 'steadfast')).toBe('steadfast');
  expect(usualCourier(ready, 'carrybee')).toBe('pathao');
  expect(usualCourier([], 'pathao')).toBeNull();
  expect([courierName('carrybee'), courierName('other'), courierName(null)]).toEqual([
    'Carrybee',
    'other',
    '',
  ]);
});
