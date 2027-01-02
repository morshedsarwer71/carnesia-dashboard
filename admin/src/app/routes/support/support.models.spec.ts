import { ChatText, isTooLate, merged } from './support.models';

const text = (id: number, problem: string | null = null) => ({ id, problem }) as ChatText;

describe('merged', () => {
  it('keeps older messages, in order, and takes the newer state of each', () => {
    expect(merged([text(3), text(4)], [text(4, 'late'), text(5)])).toEqual([
      text(3),
      text(4, 'late'),
      text(5),
    ]);
    expect(merged([text(3)], [text(1), text(2)]).map(x => x.id)).toEqual([1, 2, 3]);
  });
});

describe('isTooLate', () => {
  const now = Date.parse('2027-01-02T12:00:00+06:00');

  it('is so a day after the customer wrote, but never on the own website', () => {
    const customerAt = '2027-01-01T11:59:00+06:00';
    expect(isTooLate({ channel: 'whatsapp', customerAt }, now)).toBe(true);
    expect(isTooLate({ channel: 'website', customerAt }, now)).toBe(false);
    expect(isTooLate({ channel: 'messenger', customerAt: '2027-01-01T12:01:00+06:00' }, now)).toBe(
      false
    );
  });
});
