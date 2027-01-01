import { PurchaseItem } from '../warehouse.models';
import { stepsOf } from './quantities';

const item = (ordered: number, good = 0, damaged = 0, labelled = 0, putAway = 0) =>
  ({ ordered, good, damaged, labelled, putAway, scanBy: 0 }) as PurchaseItem;
const states = (...x: Parameters<typeof stepsOf>) =>
  stepsOf(...x).map(y => `${y.state} ${y.done}/${y.of}`);

describe('stepsOf', () => {
  it('shows every step before anything arrived', () => {
    const waiting = ['now 0/0', 'later 0/0', 'later 0/0', 'later 0/0', 'later 0/0'];
    expect(states([item(5)], true, false)).toEqual(waiting);
    expect(states([item(5)], false, false)[1]).toBe('now 0/5');
  });

  it('lets several steps wait when a delivery came in parts', () => {
    expect(states([item(5, 3, 1, 2, 1)], false, false)).toEqual([
      'done 0/0',
      'now 4/5',
      'now 2/3',
      'now 1/2',
      'done 0/0',
    ]);
  });

  it('closes a purchase of which the rest never comes', () => {
    expect(states([item(5, 3, 0, 3, 3)], false, true)[1]).toBe('done 3/3');
  });
});
