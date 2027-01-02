import { AbstractControl, ValidationErrors } from '@angular/forms';
import { ScanBy } from '@shared/labels';
import { toBase64 } from '@shared/shrink-picture';
import { CategoryBranch, CategoryPick, Product, ProductFields } from '../products.models';

export const EMPTY_FORM = {
  name: '',
  sku: '',
  brandId: null as number | null,
  origin: '',
  categories: [] as string[],
  mrp: null as number | null,
  discount: 0,
  isPercent: false,
  vat: 0,
  size: '',
  colorName: '',
  colorCode: '#888888',
  weight: null as number | null,
  uom: 'g',
  dimension: '',
  shelfLife: 0,
  points: 0,
  isNewArrival: false,
  scanBy: ScanBy.Piece as ScanBy,
  inParts: false,
  looseUnit: '',
  looseSize: null as number | null,
  loosePrice: null as number | null,
  looseFractions: false,
  warrantyMonths: null as number | null,
  asksSerial: false,
  description: '',
  details: '',
  metaTitle: '',
  metaTags: '',
  searchTags: '',
  metaDescription: '',
};

export type FormValue = typeof EMPTY_FORM;

export interface CategoryOption {
  key: string;
  label: string;
}

export const keyOf = (x: CategoryPick) =>
  [x.parentCatId, x.childCatId ?? 0, x.gChildCatId ?? 0].join('-');

export function pickOf(key: string): CategoryPick {
  const [parentCatId, childCatId, gChildCatId] = key.split('-').map(Number);
  return { parentCatId, childCatId, gChildCatId };
}

/** The tree as one list: "Skin care", "Skin care › Face". */
export function categoryOptions(tree: CategoryBranch[]): CategoryOption[] {
  return tree.flatMap(top => [
    { key: `${top.id}-0-0`, label: top.parentCat },
    ...(top.child ?? []).flatMap(middle => [
      { key: `${top.id}-${middle.id}-0`, label: `${top.parentCat} › ${middle.childCat}` },
      ...(middle.grandChild ?? []).map(last => ({
        key: `${top.id}-${middle.id}-${last.id}`,
        label: `${top.parentCat} › ${middle.childCat} › ${last.gChildCat}`,
      })),
    ]),
  ]);
}

export function toForm(product: Product): FormValue {
  return {
    name: product.productName,
    sku: product.productsku,
    brandId: product.brandId,
    origin: product.originId ?? '',
    categories: product.prodCategories.map(keyOf),
    mrp: product.mrp,
    discount: product.discount ?? 0,
    isPercent: product.isPercent,
    vat: product.vatAmount ?? 0,
    size: product.sizeOrQty ?? '',
    colorName: product.colorName ?? '',
    colorCode: product.colorCode ?? EMPTY_FORM.colorCode,
    weight: product.weight,
    uom: product.uom ?? 'g',
    dimension: product.productDimension ?? '',
    shelfLife: product.shelfLife ?? 0,
    points: product.productPoints ?? 0,
    isNewArrival: product.isNewArrival ?? false,
    scanBy: product.scanBy,
    inParts: !!product.till.looseUnit,
    looseUnit: product.till.looseUnit ?? '',
    looseSize: product.till.looseSize,
    loosePrice: product.till.loosePrice,
    looseFractions: product.till.looseFractions,
    warrantyMonths: product.till.warrantyMonths,
    asksSerial: product.till.asksSerial,
    description: product.description ?? '',
    details: htmlToText(fromBase64(product.richDescription)),
    metaTitle: product.metaTitle ?? '',
    metaTags: product.metaTags ?? '',
    searchTags: product.seachTags ?? '',
    metaDescription: product.metaDescription ?? '',
  };
}

/** The API replaces every field, so what this form does not show is sent back as it was. */
export function toFields(form: FormValue, parentId: number, before?: Product): ProductFields {
  const size = form.size.trim();
  const colorName = form.colorName.trim();
  const same = size === (before?.sizeOrQty ?? '') && colorName === (before?.colorName ?? '');
  return {
    productName: form.name.trim(),
    productsku: form.sku.trim(),
    productParentId: parentId,
    weight: form.weight ?? 0,
    uom: form.uom,
    productDimension: form.dimension.trim(),
    isPublish: before?.isPublish ?? false,
    isHasFreeProd: before?.isHasFreeProd ?? false,
    isNewArrival: form.isNewArrival,
    productPoints: form.points ?? 0,
    shelfLife: form.shelfLife ?? 0,
    description: form.description.trim(),
    // The website shows the size when this is true, and the colour when it is not.
    isSize: before && same ? before.isSize : !!size || !colorName,
    sizeOrQty: size,
    colorCode: colorName ? form.colorCode : same ? (before?.colorCode ?? null) : null,
    colorName: colorName || (before?.colorName === '' ? '' : null),
    metaTitle: form.metaTitle.trim(),
    metaTags: form.metaTags.trim(),
    seachTags: form.searchTags.trim(),
    metaDescription: form.metaDescription.trim(),
    vatAmount: form.vat ?? 0,
    mrp: form.mrp ?? 0,
    isPercent: form.isPercent,
    discount: form.discount ?? 0,
    upSells: before?.upSells ?? null,
    crossSells: before?.crossSells ?? null,
    till: {
      looseUnit: form.inParts ? form.looseUnit.trim() : null,
      looseSize: form.inParts ? form.looseSize : null,
      loosePrice: form.inParts ? form.loosePrice : null,
      looseFractions: form.inParts && form.looseFractions,
      warrantyMonths: form.warrantyMonths || null,
      asksSerial: form.asksSerial,
    },
  };
}

export function salesPrice({ mrp, discount, isPercent }: FormValue): number {
  const full = mrp ?? 0;
  return isPercent ? full - (full * (discount ?? 0)) / 100 : full - (discount ?? 0);
}

/** An unchanged text keeps the formatting that it was written with. */
export function detailsToSend(details: string, before?: Product): string {
  const old = before?.richDescription;
  return old != null && htmlToText(fromBase64(old)) === details ? old : htmlBase64(details);
}

/** True when the text holds more than paragraphs, such as bold words, lists or pictures. */
export function hasFormatting(product: Product): boolean {
  return /<(?!\/?(p|br|div)\s*\/?>)[a-z/]/i.test(fromBase64(product.richDescription));
}

/** For the fields that only goods sold in parts need. */
export function neededInParts({ value, parent }: AbstractControl): ValidationErrors | null {
  if (!parent?.get('inParts')?.value) return null;
  return (typeof value === 'string' ? value.trim() : value > 0) ? null : { required: true };
}

/** The API keeps at most 5000 letters of base64. */
export function detailsFit({ value }: AbstractControl<string>): ValidationErrors | null {
  return htmlBase64(value).length > 5000 ? { tooLong: true } : null;
}

function htmlBase64(text: string): string {
  const safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = safe
    .split(/\n{2,}/)
    .filter(part => part.trim())
    .map(part => `<p>${part.trim().replace(/\n/g, '<br>')}</p>`)
    .join('');
  return toBase64(new TextEncoder().encode(html));
}

export function htmlToText(html: string): string {
  const page = new DOMParser().parseFromString(html, 'text/html');
  page.querySelectorAll('br').forEach(x => x.replaceWith('\n'));
  page.querySelectorAll('p, div, li, h1, h2, h3, h4, tr').forEach(x => x.append('\n\n'));
  return (page.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
}

export function fromBase64(text: string | null): string {
  if (!text) return '';
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(text), x => x.charCodeAt(0)));
  } catch {
    // Some old products hold the plain text.
    return text;
  }
}
