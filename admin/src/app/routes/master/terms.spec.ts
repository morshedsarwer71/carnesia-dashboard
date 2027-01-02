import { describe, expect, it } from 'vitest';
import { feeFields, feesOfForm, feesToForm } from './terms';

describe('the fees of a merchant', () => {
  const fees = { monthly: 500, modules: { pos: 300 }, units: { orders: 1.5 } };

  it('come back from the form as they went in, without what is free', () => {
    expect(feesOfForm(feesToForm(fees))).toEqual(fees);
  });

  it('count an emptied field as free', () => {
    expect(feesOfForm({ ...feesToForm(fees), 'monthly': null, 'unit:orders': '' })).toEqual({
      monthly: 0,
      modules: { pos: 300 },
      units: {},
    });
  });

  it('are asked only for chosen modules', () => {
    const shown = feeFields()
      .filter(x => x.when!({ modules: ['pos'] }))
      .map(x => x.key);
    expect(shown).toContain('module:pos');
    expect(shown).not.toContain('module:reports');
  });
});
