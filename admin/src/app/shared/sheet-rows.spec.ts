import { linesOfSheet } from './sheet-rows';

describe('linesOfSheet', () => {
  it('reads other names, Bengali digits and the same product twice', () => {
    const sheet = [
      ['Product Name', 'sku', 'QTY', 'Lifting Price'],
      ['Shirt', ' A-1 ', '১২', '৳1,250.50'],
      ['', '', '', ''],
      ['Shirt', 'a-1', '3', '1200'],
      ['Mug', 'B', '1.5', 'x'],
    ];
    expect(linesOfSheet(sheet, true)).toEqual([
      { sku: 'a-1', quantity: 15, price: 1200 },
      { sku: 'B', quantity: null, price: null },
    ]);
  });

  it('needs its columns', () => {
    expect(linesOfSheet([['SKU', 'Quantity']], true)).toBeNull();
    expect(linesOfSheet([['SKU', 'Quantity']], false)).toEqual([]);
    expect(linesOfSheet([], false)).toBeNull();
  });
});
