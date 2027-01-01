import { code128 } from './code128';

it('puts two digits in one sign and ends with the check and the stop', () => {
  // Start, 7 pairs, change of set, last digit and check are 11 wide each, the stop 13.
  expect(code128('100000000000001').width).toBe(11 * 11 + 13);
  expect(code128('1234').width).toBe(4 * 11 + 13);
});

it('draws the bars of a known code', () => {
  // Start B, H, I, check 20, stop
  const { bars, width } = code128('HI');
  expect(width).toBe(4 * 11 + 13);
  expect(bars.slice(0, 3)).toEqual([
    [0, 2],
    [3, 1],
    [6, 1],
  ]);
});

it('refuses what the barcode cannot hold', () => {
  expect(() => code128('শাড়ি')).toThrow();
});
