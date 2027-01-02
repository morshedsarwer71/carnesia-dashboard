import { SAMPLE, rowsOf } from './import-rows';

describe('rowsOf', () => {
  it('reads the sample that people download', () => {
    const rows = rowsOf(SAMPLE.map(row => row.map(String)))!;
    expect(rows).toHaveLength(4);
    expect(rows[3]).toMatchObject({ looseUnit: 'strip', looseSize: 10, asksSerial: false });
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

  it('takes the other columns as fields of the kind', () => {
    const rows = rowsOf([
      ['SKU', 'Name', 'MRP', 'Kind', 'Author', 'Pages'],
      ['A', 'Novel', '100', 'Book', 'Humayun', ''],
      ['B', 'Mug', '100', '', 'x', ''],
    ])!;
    expect(rows[0]).toMatchObject({ kind: 'Book', fields: { Author: 'Humayun' } });
    expect(rows[1].fields).toBeUndefined();
  });

  it('refuses a sheet without the needed columns', () => {
    expect(rowsOf([['Name'], ['Mug']])).toBeNull();
  });
});
