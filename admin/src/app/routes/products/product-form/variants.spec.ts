import { signal } from '@angular/core';
import { VariantDraft, commonStart, sizesOf, variantKey } from './variants';

const draft = (taken: string[] = []) =>
  new VariantDraft(signal('SH'), signal<number | null>(500), signal(taken), mrp => mrp >= 50);

describe('variants', () => {
  it('reads sizes once each', () => {
    expect(sizesOf(' S, M ,m,, L')).toEqual(['S', 'M', 'L']);
  });

  it('finds what SKUs begin with', () => {
    expect(commonStart(['SH-RED-M', 'SH-RED-L'])).toBe('SH-RED');
    expect(commonStart(['SH'])).toBe('SH');
  });

  it('makes a row for each colour in each size, but not for those that exist', () => {
    const x = draft([variantKey('Red', 'm')]);
    expect(x.rows()).toEqual([]);
    x.addColor();
    x.addColor();
    x.changeColor(1, { name: 'Red', code: '#ff0000' });
    x.changeColor(2, { name: 'নীল' });
    x.sizes.set('M, L');
    expect(x.rows().map(r => [r.label, r.sku])).toEqual([
      ['Red, L', 'SH-RED-L'],
      ['নীল, M', 'SH-2-M'],
      ['নীল, L', 'SH-3-L'],
    ]);
    x.edit('1|L', { left: true });
    expect([x.rows().length, x.leftOut()]).toEqual([2, 1]);
    x.bringBack();
    expect(x.rows().length).toBe(3);
  });

  it('marks a SKU given twice and a price below the discount', () => {
    const x = draft();
    x.sizes.set('S, M, L');
    expect(x.complete()).toBe(true);
    x.edit('0|S', { sku: 'sh-m' });
    x.edit('0|L', { mrp: 40 });
    expect(x.rows().map(r => [r.skuWrong, r.mrpWrong])).toEqual([
      [true, false],
      [true, false],
      [false, true],
    ]);
  });

  it('gives each variant the pictures of its colour before those for all', () => {
    const x = draft();
    x.addColor();
    x.addColor();
    x.changeColor(1, { name: 'Red' });
    x.changeColor(2, { name: 'Blue' });
    const pictures = [{ colorId: 0 }, { colorId: 1 }];
    expect(x.toSend(pictures).map(v => v.images)).toEqual([[1, 0], [0]]);
    expect(x.withoutPicture([{ colorId: 1 }])).toBe(true);
  });
});
