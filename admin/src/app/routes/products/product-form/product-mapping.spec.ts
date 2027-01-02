import { toBase64 } from '@shared/shrink-picture';
import { Product } from '../products.models';
import {
  categoryOptions,
  detailsToSend,
  fromBase64,
  hasFormatting,
  pickOf,
  salesPrice,
  toFields,
  toForm,
} from './product-mapping';

const html = (text: string) => toBase64(new TextEncoder().encode(text));

const product: Product = {
  id: 5,
  productName: 'নিম ফেসওয়াশ',
  productsku: 'BT-1162',
  productParentId: 9,
  productParentName: null,
  productType: 'Simple',
  brandId: 2,
  originId: 'Bangladesh',
  waitingMRP: null,
  weight: 50,
  uom: 'ml',
  productDimension: '5x5x12',
  isPublish: true,
  isHasFreeProd: true,
  isNewArrival: true,
  productPoints: 3,
  shelfLife: 365,
  description: 'short',
  isSize: false,
  sizeOrQty: '',
  colorCode: '#aabbcc',
  colorName: 'Green',
  metaTitle: 'a',
  metaTags: 'b',
  seachTags: 'c',
  metaDescription: 'd',
  vatAmount: 5,
  mrp: 260,
  isPercent: false,
  discount: 20,
  upSells: 'X1',
  crossSells: 'X2',
  till: {
    looseUnit: 'strip',
    looseSize: 10,
    loosePrice: 28,
    looseFractions: false,
    warrantyMonths: null,
    asksSerial: false,
  },
  richDescription: html('<p>এক</p><p>two<br>three</p>'),
  prodCategories: [{ parentCatId: 1, childCatId: 4, gChildCatId: 0 }],
  scanBy: 2,
  kindId: null,
  details: null,
  images: [],
};

describe('product form', () => {
  it('sends back unchanged everything that was not edited', () => {
    const fields = toFields(toForm(product), product.productParentId, product);
    expect(product).toMatchObject(fields);
    expect(toForm(product).categories.map(pickOf)).toEqual(product.prodCategories);
  });

  it('keeps the formatting of an unchanged text and makes paragraphs of a new one', () => {
    const bold = { ...product, richDescription: html('<p><b>এক</b></p>') };
    expect(hasFormatting(bold)).toBe(true);
    expect(hasFormatting(product)).toBe(false);
    expect(toForm(product).details).toBe('এক\n\ntwo\nthree');
    expect(detailsToSend('এক', bold)).toBe(bold.richDescription);
    expect(fromBase64(detailsToSend('a <b> & c\nd\n\ne', bold))).toBe(
      '<p>a &lt;b&gt; &amp; c<br>d</p><p>e</p>'
    );
  });

  it('lists all three levels of categories', () => {
    const tree = [
      {
        id: 1,
        parentCat: 'Skin',
        child: [{ id: 4, childCat: 'Face', grandChild: [{ id: 7, gChildCat: 'Wash' }] }],
      },
    ];
    expect(categoryOptions(tree)).toEqual([
      { key: '1-0-0', label: 'Skin' },
      { key: '1-4-0', label: 'Skin › Face' },
      { key: '1-4-7', label: 'Skin › Face › Wash' },
    ]);
  });

  it('works out the price for both kinds of discount', () => {
    const form = { ...toForm(product), mrp: 200, discount: 10 };
    expect(salesPrice({ ...form, isPercent: false })).toBe(190);
    expect(salesPrice({ ...form, isPercent: true })).toBe(180);
  });
});
