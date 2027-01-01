import { Signal, computed, signal } from '@angular/core';
import { NewVariant } from '../products.models';

export interface Color {
  id: number;
  name: string;
  code: string;
}

export interface VariantRow {
  key: string;
  color: Color | null;
  size: string | null;
  label: string;
  sku: string;
  mrp: number | null;
  skuWrong: boolean;
  mrpWrong: boolean;
}

interface Edit {
  sku?: string;
  mrp?: number | null;
  left?: boolean;
}

/** The same colour and size, whatever the letters' case. The API compares in the same way. */
export const variantKey = (color?: string | null, size?: string | null) =>
  `${(color ?? '').trim().toLowerCase()}|${(size ?? '').trim().toLowerCase()}`;

/** "S, M, L" as a list, each size once. */
export function sizesOf(text: string): string[] {
  const found = new Map<string, string>();
  for (const part of text.split(/[,،\n]/)) {
    const size = part.trim();
    if (size && !found.has(size.toLowerCase())) found.set(size.toLowerCase(), size);
  }
  return [...found.values()];
}

/** For a SKU only plain letters and digits are safe to print and scan, so a Bangla name gives nothing. */
const skuPart = (text: string) =>
  text
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** What several SKUs begin with: "SH-RED-M" and "SH-RED-L" give "SH-RED". */
export function commonStart(skus: string[]): string {
  if (skus.length < 2) return skus[0] ?? '';
  let start = skus[0];
  for (const sku of skus) while (!sku.startsWith(start)) start = start.slice(0, -1);
  return start.replace(/[-_ ]+$/, '');
}

/** The colours and sizes of a product that is being added, and one row for each pair. */
export class VariantDraft {
  readonly colors = signal<Color[]>([]);
  readonly sizes = signal('');
  private readonly edits = signal<Record<string, Edit>>({});
  private lastId = 0;

  /** Colours that have a name. */
  readonly namedColors = computed(() => this.colors().filter(x => x.name.trim()));

  constructor(
    private readonly skuStart: Signal<string>,
    private readonly mrp: Signal<number | null>,
    /** Keys of the variants that the product has already. */
    private readonly taken: Signal<string[]>,
    private readonly priceFits: (mrp: number) => boolean
  ) {}

  private readonly pairs = computed(() => {
    const colors: (Color | null)[] = this.namedColors().length ? this.namedColors() : [null];
    const typed = sizesOf(this.sizes());
    const sizes: (string | null)[] = typed.length ? typed : [null];
    if (colors[0] === null && sizes[0] === null) return [];
    const seen = new Set(this.taken());
    return colors
      .flatMap(color => sizes.map(size => ({ color, size })))
      .filter(({ color, size }) => {
        const key = variantKey(color?.name, size);
        return !seen.has(key) && !!seen.add(key);
      });
  });

  readonly rows = computed<VariantRow[]>(() => {
    const edits = this.edits();
    const start = this.skuStart().trim();
    const rows = this.pairs()
      .map(({ color, size }, index) => {
        const key = `${color?.id ?? 0}|${size ?? ''}`;
        const edit = edits[key] ?? {};
        const parts = [color?.name, size].filter(x => x != null);
        const ending = parts.map(x => skuPart(x) || String(index + 1));
        return {
          key,
          color,
          size,
          label: parts.map(x => x.trim()).join(', '),
          left: edit.left,
          sku: edit.sku ?? [start, ...ending].filter(x => x).join('-'),
          mrp: edit.mrp !== undefined ? edit.mrp : this.mrp(),
        };
      })
      .filter(x => !x.left);
    const count = new Map<string, number>();
    for (const { sku } of rows) {
      const small = sku.trim().toLowerCase();
      count.set(small, (count.get(small) ?? 0) + 1);
    }
    return rows.map(({ left: _, ...row }) => ({
      ...row,
      skuWrong: !row.sku.trim() || count.get(row.sku.trim().toLowerCase())! > 1,
      mrpWrong: !row.mrp || row.mrp <= 0 || !this.priceFits(row.mrp),
    }));
  });

  readonly leftOut = computed(() => this.pairs().length - this.rows().length);
  readonly changed = computed(() => this.colors().length > 0 || this.sizes().trim() !== '');
  readonly complete = computed(
    () => this.rows().length > 0 && this.rows().every(x => !x.skuWrong && !x.mrpWrong)
  );

  addColor() {
    this.colors.update(all => [...all, { id: ++this.lastId, name: '', code: '#888888' }]);
  }

  changeColor(id: number, change: Partial<Color>) {
    this.colors.update(all => all.map(x => (x.id === id ? { ...x, ...change } : x)));
  }

  dropColor(id: number) {
    this.colors.update(all => all.filter(x => x.id !== id));
  }

  edit(key: string, change: Edit) {
    this.edits.update(all => ({ ...all, [key]: { ...all[key], ...change } }));
  }

  /** Brings back the rows that were taken out. */
  bringBack() {
    this.edits.update(all =>
      Object.fromEntries(Object.entries(all).map(([key, x]) => [key, { ...x, left: false }]))
    );
  }

  /** Each variant shows the pictures of its own colour first and then those for all. */
  toSend(pictures: { colorId: number }[]): NewVariant[] {
    return this.rows().map(row => ({
      sku: row.sku.trim(),
      colorName: row.color?.name.trim() ?? null,
      colorCode: row.color?.code ?? null,
      size: row.size,
      mrp: row.mrp!,
      images: this.picturesOf(row, pictures),
    }));
  }

  withoutPicture(pictures: { colorId: number }[]): boolean {
    return this.rows().some(row => this.picturesOf(row, pictures).length === 0);
  }

  private picturesOf(row: VariantRow, pictures: { colorId: number }[]): number[] {
    const known = new Set(this.namedColors().map(x => x.id));
    const own = pictures.flatMap((x, i) => (row.color && x.colorId === row.color.id ? [i] : []));
    const forAll = pictures.flatMap((x, i) => (known.has(x.colorId) ? [] : [i]));
    return [...own, ...forAll];
  }
}
