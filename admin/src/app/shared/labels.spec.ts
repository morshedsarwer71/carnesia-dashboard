import { alike, scanned } from './labels';

const pieces = [
  { uid: '1', label: 'SALT-1', price: 20 },
  { uid: '2', label: '100000000000002', price: 90 },
  { uid: '3', label: 'SALT-1', price: 20 },
  { uid: '4', label: 'SALT-1', price: 25 },
];

describe('pieces with the same label', () => {
  it('stand on one line', () => {
    expect(alike(pieces).map(x => x.pieces.map(y => y.uid))).toEqual([['1', '3', '4'], ['2']]);
    expect(alike(pieces, x => x.price)).toHaveLength(3);
  });

  it('are found by what is printed on them', () => {
    expect(scanned(pieces, 'salt-1', 2).map(x => x.uid)).toEqual(['1', '3']);
    expect(scanned(pieces, 'SALT-1', 4)).toEqual([]);
    expect(scanned(pieces, '2', 1)).toEqual([]);
  });
});
