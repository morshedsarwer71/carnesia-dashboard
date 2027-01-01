import { readCsv, toCsv } from './spreadsheet';

describe('spreadsheet', () => {
  it('reads quotes, commas and line breaks inside a cell', () => {
    expect(readCsv('\uFEFFName,Note\r\n"Shirt, red","say ""hi""\nthere"\r\n')).toEqual([
      ['Name', 'Note'],
      ['Shirt, red', 'say "hi"\nthere'],
    ]);
  });

  it('reads files that use semicolons', () => {
    expect(readCsv('a;b\n1;2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('writes what it can read again, and no formula', () => {
    expect(readCsv(toCsv([['a,b', 'x "y"', 5]]))).toEqual([['a,b', 'x "y"', '5']]);
    expect(toCsv([['=1+1', -5]])).toBe('\'=1+1,-5');
  });
});
