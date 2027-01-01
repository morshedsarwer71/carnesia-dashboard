import { roundUp } from '@shared/bar-chart';
import { daysOf, keysOf } from './period';

describe('periods of a report', () => {
  it('end today or with the last month', () => {
    expect(daysOf('week', '2027-01-03')).toEqual({ from: '2026-12-28', to: '2027-01-03' });
    expect(daysOf('last_month', '2027-03-31')).toEqual({ from: '2027-02-01', to: '2027-02-28' });
    expect(daysOf('year', '2027-03-31')).toEqual({ from: '2027-01-01', to: '2027-03-31' });
  });

  it('hold days and months without sales', () => {
    expect(keysOf('day', '2027-02-27', '2027-03-01T00:00:00')).toEqual([
      '2027-02-27',
      '2027-02-28',
      '2027-03-01',
    ]);
    expect(keysOf('month', '2026-11-30', '2027-01-01')).toEqual(['2026-11', '2026-12', '2027-01']);
  });
});

describe('the axis of a chart', () => {
  it('ends at a round number above every value', () => {
    expect([0, 1, 7, 41_000, 1_000].map(roundUp)).toEqual([0, 1, 10, 50_000, 1_000]);
  });
});
