import { latin } from './phone';
import { BillLine, Invoice } from './parcels.models';

/** How the columns of a courier's sheet may be called. Spaces, signs and capitals do not matter. */
const COLUMNS: [key: keyof BillLine, name: RegExp][] = [
  ['consignmentId', /consignment|tracking/],
  ['collected', /collected/],
  ['codCharge', /^cod.*(fee|charge)/],
  ['returnCharge', /return.*(fee|charge)/],
  ['deliveryCharge', /delivery.*(fee|charge)/],
  ['otherCharge', /(other|extra|additional).*(fee|charge)|^other$/],
];

/** The first line of the sheet that we hand out. */
export const SHEET_HEAD = [
  'Consignment ID',
  'Collected Amount',
  'Delivery Fee',
  'COD Fee',
  'Return Fee',
  'Other Fee',
];

/** The lines of a courier's bill from a sheet. Null when no column holds consignment numbers. */
export function billLines(rows: string[][]): BillLine[] | null {
  const names = rows.map(row => row.map(x => x.toLowerCase().replace(/[^a-z]/g, '')));
  const head = names.findIndex(row => row.some(x => COLUMNS[0][1].test(x)));
  if (head < 0) return null;
  const taken = new Set<number>();
  const places = COLUMNS.map(([key, name]) => {
    const at = names[head].findIndex((x, i) => !taken.has(i) && name.test(x));
    taken.add(at);
    return [key, at] as const;
  }).filter(([, at]) => at >= 0);
  return rows
    .slice(head + 1)
    .map(row => {
      const line: BillLine = { consignmentId: '' };
      for (const [key, at] of places) {
        const cell = (row[at] ?? '').trim();
        if (key === 'consignmentId') line.consignmentId = cell;
        else if (cell) {
          const amount = Number(latin(cell).replace(/[,৳\s]/g, ''));
          if (Number.isFinite(amount)) line[key] = amount;
        }
      }
      return line;
    })
    .filter(x => x.consignmentId);
}

/**
 * What the bill does to the shop's bank: above 0 the courier pays the cash that he collected less
 * his charges, below 0 he takes money for his charges.
 */
export const netOf = (x: Pick<Invoice, 'received' | 'stated' | 'expected'>) =>
  x.received ?? x.stated ?? x.expected;
