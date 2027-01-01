import { ScanBy } from '@shared/labels';
import { PurchaseItem } from '../warehouse.models';

/** What a number field holds. Null when it is empty or not a number. */
export const amountOf = (text: string) =>
  text.trim() === '' || Number.isNaN(Number(text)) ? null : Number(text);

export const isWhole = (x: number | null): x is number =>
  x !== null && Number.isInteger(x) && x >= 0;

/** The day in this time zone, as a date field and the API write it. */
export const localDay = (x: Date) =>
  [x.getFullYear(), x.getMonth() + 1, x.getDate()].map(n => String(n).padStart(2, '0')).join('-');

/** How many pieces wait for each of the steps after the approval. */
export const waiting = {
  arrival: (x: PurchaseItem) => x.ordered - x.good - x.damaged,
  labels: (x: PurchaseItem) => x.good - x.labelled,
  shelf: (x: PurchaseItem) => x.labelled - x.putAway,
};
export type Step = keyof typeof waiting;

export const sumOf = (items: PurchaseItem[], step: Step) =>
  items.reduce((sum, x) => sum + Math.max(0, waiting[step](x)), 0);

export interface StepLine {
  code: string;
  name: string;
  sku: string;
  /** The most that can be entered. */
  left: number;
  amount: number | null;
  damaged: number | null;
  /** As a date field writes it. Empty: none. */
  expiry: string;
  /** The batch or lot number of the maker. */
  lot: string;
  scanBy: ScanBy;
}

/** One line for each product that waits, filled in with all that is left. */
export const linesFor = (items: PurchaseItem[], step: Step): StepLine[] =>
  items
    .filter(x => waiting[step](x) > 0)
    .map(x => ({
      code: x.productCode,
      name: x.productName,
      sku: x.sku,
      left: waiting[step](x),
      amount: waiting[step](x),
      damaged: 0,
      expiry: '',
      lot: '',
      scanBy: x.scanBy,
    }));

export const isWrong = (x: StepLine) =>
  !isWhole(x.amount) || !isWhole(x.damaged) || x.amount + x.damaged > x.left;
