import { Field } from '@shared/record-dialog';

/** What coupons, offers, combos and campaigns have in common. Times are those of Dhaka. */
export interface Promotion {
  isOn: boolean;
  from: string;
  to: string;
}

/** Is it on, and is it on now? */
export function stateOf({ isOn, from, to }: Promotion, now = dhakaNow()) {
  if (momentOf(to) < now) return 'over';
  if (!isOn) return 'off';
  return momentOf(from) > now ? 'later' : 'on';
}

/** As the API writes times: without a zone, in Dhaka. */
export const dhakaNow = (addDays = 0) =>
  new Date(Date.now() + (addDays * 24 + 6) * 3_600_000).toISOString().slice(0, 16);

/** The value of a field for a day and a time. */
export const momentOf = (time: string) => time.slice(0, 16);

interface Period {
  from: string;
  to: string;
}

export const periodFields = <T extends Period>(): Field<T>[] => [
  { key: 'from', label: 'promo.from', kind: 'moment', required: true },
  { key: 'to', label: 'promo.to', kind: 'moment', required: true },
];

export const wrongPeriod = ({ from, to }: Period) => (to <= from ? 'promo.ends_first' : null);

export const PERCENT_OR_TAKA = [
  { value: false, label: 'promo.taka' },
  { value: true, label: 'promo.percent' },
];
