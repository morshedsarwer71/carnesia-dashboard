import { SAMPLE, rowsOf } from './import-rows';

describe('rowsOf', () => {
  it('reads the sample that people download', () => {
    const rows = rowsOf(SAMPLE.map(row => row.map(String)))!;
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ line: 2, sku: 'POLO-RED-M', mrp: 950, discount: 10 });
    expect(rows[0].isPercent).toBe(true);
    expect(rows[2]).toMatchObject({ discount: 20, isPercent: false, size: null });
  });

  it('keeps the line numbers when there are empty lines, and reads Bangla numbers', () => {
    const rows = rowsOf([
      ['SKU', 'name', 'MRP'],
      ['', '', ''],
      ['A', 'Mug', '৳ ১,২০০'],
    ])!;
    expect(rows).toEqual([expect.objectContaining({ line: 3, mrp: 1200, brand: null })]);
  });

  it('refuses a sheet without the needed columns', () => {
    expect(rowsOf([['Name'], ['Mug']])).toBeNull();
  });
});
