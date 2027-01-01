import { stateOf, wrongPeriod } from './promotions';

describe('promotions', () => {
  const now = '2027-01-10T12:00';
  const from = '2027-01-10T12:00:00';
  const to = '2027-01-20T12:00:00';

  it('begin in their first minute and end after their last', () => {
    expect(stateOf({ isOn: true, from, to }, now)).toBe('on');
    expect(stateOf({ isOn: true, from, to }, '2027-01-10T11:59')).toBe('later');
    expect(stateOf({ isOn: true, from, to }, '2027-01-20T12:01')).toBe('over');
    expect(stateOf({ isOn: false, from, to }, now)).toBe('off');
  });

  it('cannot end before they begin', () => {
    expect(wrongPeriod({ from: to, to: from })).toBe('promo.ends_first');
    expect(wrongPeriod({ from, to })).toBeNull();
  });
});
