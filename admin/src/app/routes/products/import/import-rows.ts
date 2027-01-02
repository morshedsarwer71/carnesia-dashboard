import { numberOf } from '@shared/sheet-rows';

/** The columns of the spreadsheet. The first name is the one in the sample file. */
const COLUMNS = {
  name: ['Name', 'Product Name'],
  brand: ['Brand'],
  category: ['Category'],
  color: ['Colour', 'Color', 'Color Name'],
  colorCode: ['Colour code', 'Color Code'],
  size: ['Size', 'Size Or Qty'],
  sku: ['SKU', 'Product SKU'],
  mrp: ['MRP', 'Price'],
  discount: ['Discount', 'Discount Amount'],
  vat: ['VAT %', 'VAT', 'Vat Amount'],
  weight: ['Weight'],
  unit: ['Unit', 'UOM'],
  origin: ['Made in', 'Origin'],
  description: ['Description'],
  picture: ['Picture address', 'Picture', 'Image'],
  looseUnit: ['Part'],
  looseSize: ['Parts in a pack'],
  loosePrice: ['Price of a part'],
  looseFractions: ['Sold by weight'],
  warrantyMonths: ['Warranty months', 'Warranty'],
  asksSerial: ['Serial number'],
  kind: ['Kind', 'Kind of product'],
} as const;
type Column = keyof typeof COLUMNS;
const NUMBERS: readonly string[] = [
  ...['mrp', 'discount', 'vat', 'weight'],
  ...['looseSize', 'loosePrice', 'warrantyMonths'],
];
/** Anything that stands there means yes, except a no. */
const SWITCHES: readonly string[] = ['looseFractions', 'asksSerial'];
const NO = ['', 'no', 'n', '0', 'না'];

export const SAMPLE = [
  Object.values(COLUMNS).map(x => x[0]),
  ['Polo shirt', 'Aarong', 'Men > Shirts', 'Red', '', 'M', 'POLO-RED-M', 950, '10%', 5],
  ['Polo shirt', 'Aarong', 'Men > Shirts', 'Red', '', 'L', 'POLO-RED-L', 950, '10%', 5],
  ['Coffee mug', 'Aarong', 'Home', '', '', '', 'MUG-1', 350, 20, 5],
  [
    ...['Napa 500 mg', 'Beximco', 'Medicine', '', '', '', 'NAPA-500', 120, '', ''],
    ...['', '', '', '', '', 'strip', 10, 12],
  ],
];

export interface ImportRow extends Partial<Record<Column, string | number | boolean | null>> {
  /** As the spreadsheet counts. */
  line: number;
  isPercent: boolean;
  /** What stands in the other columns, by their names. The API takes those of the kind. */
  fields?: Record<string, string>;
}

/** Null when a column that every product needs is not there. */
export function rowsOf(sheet: string[][]): ImportRow[] | null {
  const head = (sheet[0] ?? []).map(x => x.trim().toLowerCase());
  const places = Object.entries(COLUMNS).map(
    ([key, names]) => [key, head.findIndex(x => names.some(y => y.toLowerCase() === x))] as const
  );
  const has = (key: Column) => places.some(x => x[0] === key && x[1] >= 0);
  if (!has('name') || !has('sku') || !has('mrp')) return null;

  const known = new Set(places.map(x => x[1]));
  const others = (sheet[0] ?? [])
    .map((name, place) => ({ name: name.trim(), place }))
    .filter(x => x.name && !known.has(x.place));

  return sheet
    .map((cells, index) => ({ cells, line: index + 1 }))
    .slice(1)
    .filter(x => x.cells.some(y => y?.trim()))
    .map(({ cells, line }) => {
      const row: ImportRow = { line, isPercent: false };
      for (const [key, place] of places) {
        const text = (cells[place] ?? '').trim();
        if (key === 'discount') row.isPercent = text.endsWith('%');
        row[key as Column] = NUMBERS.includes(key)
          ? numberOf(text)
          : SWITCHES.includes(key)
            ? !NO.includes(text.toLowerCase())
            : text || null;
      }
      if (row.kind)
        row.fields = Object.fromEntries(
          others.map(x => [x.name, (cells[x.place] ?? '').trim()]).filter(x => x[1])
        );
      return row;
    });
}
