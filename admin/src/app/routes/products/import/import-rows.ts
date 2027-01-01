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
} as const;
type Column = keyof typeof COLUMNS;
const NUMBERS: readonly string[] = ['mrp', 'discount', 'vat', 'weight'];

export const SAMPLE = [
  Object.values(COLUMNS).map(x => x[0]),
  ['Polo shirt', 'Aarong', 'Men > Shirts', 'Red', '', 'M', 'POLO-RED-M', 950, '10%', 5],
  ['Polo shirt', 'Aarong', 'Men > Shirts', 'Red', '', 'L', 'POLO-RED-L', 950, '10%', 5],
  ['Coffee mug', 'Aarong', 'Home', '', '', '', 'MUG-1', 350, 20, 5],
];

export interface ImportRow extends Partial<Record<Column, string | number | null>> {
  /** As the spreadsheet counts. */
  line: number;
  isPercent: boolean;
}

/** Null when a column that every product needs is not there. */
export function rowsOf(sheet: string[][]): ImportRow[] | null {
  const head = (sheet[0] ?? []).map(x => x.trim().toLowerCase());
  const places = Object.entries(COLUMNS).map(
    ([key, names]) => [key, head.findIndex(x => names.some(y => y.toLowerCase() === x))] as const
  );
  const has = (key: Column) => places.some(x => x[0] === key && x[1] >= 0);
  if (!has('name') || !has('sku') || !has('mrp')) return null;

  return sheet
    .map((cells, index) => ({ cells, line: index + 1 }))
    .slice(1)
    .filter(x => x.cells.some(y => y?.trim()))
    .map(({ cells, line }) => {
      const row: ImportRow = { line, isPercent: false };
      for (const [key, place] of places) {
        const text = (cells[place] ?? '').trim();
        if (key === 'discount') row.isPercent = text.endsWith('%');
        row[key as Column] = NUMBERS.includes(key) ? numberOf(text) : text || null;
      }
      return row;
    });
}

/** -1 for what is no number, so that the API names the line. Null for an empty cell. */
function numberOf(text: string): number | null {
  if (!text) return null;
  const bangla = text.replace(/[০-৯]/g, x => String(x.charCodeAt(0) - 0x09e6));
  const number = Number(bangla.replace(/[৳%,\s]/g, ''));
  return Number.isFinite(number) ? number : -1;
}
