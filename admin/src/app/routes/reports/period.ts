export const PERIODS = ['today', 'week', 'days30', 'month', 'last_month', 'year', 'own'] as const;
export type Period = (typeof PERIODS)[number];

/** Today in Bangladesh, as 2027-01-31. */
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });

const shift = (day: string, days: number, months = 0) => {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + months, date + days)).toISOString().slice(0, 10);
};

/** First and last day of a period that ends today or earlier. */
export function daysOf(
  period: Exclude<Period, 'own'>,
  now = today()
): { from: string; to: string } {
  const first = now.slice(0, 8) + '01';
  switch (period) {
    case 'today':
      return { from: now, to: now };
    case 'week':
      return { from: shift(now, -6), to: now };
    case 'days30':
      return { from: shift(now, -29), to: now };
    case 'month':
      return { from: first, to: now };
    case 'last_month':
      return { from: shift(first, 0, -1), to: shift(first, -1) };
    case 'year':
      return { from: now.slice(0, 4) + '-01-01', to: now };
  }
}

/** Every day or month of a period. The API leaves out those without sales. */
export function keysOf(by: 'day' | 'month', from: string, to: string): string[] {
  const length = by === 'day' ? 10 : 7;
  const keys: string[] = [];
  for (
    let day = by === 'day' ? from.slice(0, 10) : from.slice(0, 8) + '01';
    day <= to.slice(0, 10);
    day = by === 'day' ? shift(day, 1) : shift(day, 0, 1)
  )
    keys.push(day.slice(0, length));
  return keys;
}
