const COLUMNS = {
  sku: ['sku', 'product sku', 'product code'],
  quantity: ['quantity', 'qty', 'pieces', 'কয়টি', 'সংখ্যা'],
  price: ['price', 'cost', 'lifting price', 'কেনা দাম', 'দাম'],
};

export interface SheetLine {
  sku: string;
  /** Null when it is no whole number above 0. */
  quantity: number | null;
  /** Null when it is missing or no number. */
  price: number | null;
}

/** -1 for what is no number. Null for an empty cell. Bengali digits, ৳ and commas are fine. */
export function numberOf(text: string): number | null {
  if (!text) return null;
  const digits = text.replace(/[০-৯]/g, x => String(x.charCodeAt(0) - 0x09e6));
  const number = Number(digits.replace(/[৳%,\s]/g, ''));
  return Number.isFinite(number) ? number : -1;
}

/** The lines of a sheet; those with the same SKU become one. Null when a column is missing. */
export function linesOfSheet(sheet: string[][], withPrice: boolean): SheetLine[] | null {
  const head = (sheet[0] ?? []).map(x => x.trim().toLowerCase());
  const place = (key: keyof typeof COLUMNS) => head.findIndex(x => COLUMNS[key].includes(x));
  const [sku, quantity, price] = [place('sku'), place('quantity'), place('price')];
  if (sku < 0 || quantity < 0 || (withPrice && price < 0)) return null;

  const lines = new Map<string, SheetLine>();
  for (const cells of sheet.slice(1)) {
    const name = (cells[sku] ?? '').trim();
    if (!name) continue;
    const pieces = numberOf((cells[quantity] ?? '').trim());
    const cost = withPrice ? numberOf((cells[price] ?? '').trim()) : null;
    const whole = pieces !== null && pieces > 0 && Number.isInteger(pieces) ? pieces : null;
    const before = lines.get(name.toLowerCase());
    lines.set(name.toLowerCase(), {
      sku: name,
      quantity:
        whole === null || before?.quantity === null ? null : whole + (before?.quantity ?? 0),
      price: cost !== null && cost >= 0 ? cost : null,
    });
  }
  return [...lines.values()];
}
