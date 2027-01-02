import { ScanBy } from '@shared/labels';

/** One line of `GET products/list`. */
export interface ProductListItem {
  productId: number;
  parentId: number;
  productName: string;
  sku: string;
  productCode: string;
  productType: string;
  colorName: string | null;
  colorCode: string | null;
  size: string | null;
  brand: string;
  imageUrl: string | null;
  mrp: number;
  discount: number;
  isPercent: boolean;
  salesPrice: number;
  stock: number;
  isPublish: boolean;
  isNewArrival: boolean;
  scanBy: ScanBy;
}

export interface Brand {
  brandId: number;
  name: string;
}

/** `GET categories/tree`: three levels. */
export interface CategoryBranch {
  id: number;
  parentCat: string;
  child: { id: number; childCat: string; grandChild: { id: number; gChildCat: string }[] }[];
}

export interface CategoryPick {
  parentCatId: number;
  childCatId: number;
  gChildCatId: number;
}

export interface Picture {
  base64Attch: string;
  altImageName: string;
}

/** The fields that the API takes for a new product and for a changed one. */
export interface ProductFields {
  productName: string;
  productsku: string;
  productParentId: number;
  weight: number;
  uom: string;
  productDimension: string;
  isPublish: boolean;
  isHasFreeProd: boolean;
  isNewArrival: boolean;
  productPoints: number;
  shelfLife: number;
  description: string;
  isSize: boolean;
  sizeOrQty: string | null;
  colorCode: string | null;
  colorName: string | null;
  metaTitle: string;
  metaTags: string;
  /** Spelled so in the API. */
  seachTags: string;
  metaDescription: string;
  vatAmount: number;
  mrp: number;
  isPercent: boolean;
  discount: number;
  upSells: string | null;
  crossSells: string | null;
  till: TillInfo;
}

/** How the till sells a product. */
export interface TillInfo {
  /** What a part of a pack is called, such as strip or kg. Null: only whole packs are sold. */
  looseUnit: string | null;
  /** How many of them are in one pack. */
  looseSize: number | null;
  loosePrice: number | null;
  /** Such as 1.25 kg. */
  looseFractions: boolean;
  warrantyMonths: number | null;
  /** The till asks for the serial number of each piece. */
  asksSerial: boolean;
}

/** `GET products/{id}`. */
export interface Product extends ProductFields {
  id: number;
  brandId: number;
  productParentName: string | null;
  productType: string;
  originId: string;
  /** A new MRP that nobody has approved yet. Until then `mrp` stays in force. */
  waitingMRP: number | null;
  /** HTML in base64. */
  richDescription: string | null;
  kindId: number | null;
  /** The values of the fields of its kind, by the key of the field. */
  details: Record<string, string> | null;
  prodCategories: CategoryPick[];
  scanBy: ScanBy;
  images: { id: number; imageUrl: string; altImageName: string }[];
}

export interface ProductParent {
  name: string | null;
  brandId: number;
  originId: string;
  productType: string;
  /** HTML in base64. */
  description: string;
  kindDetails: { kindId: number | null; values: Record<string, string> };
}

/** What `POST products/with-variants` takes for each colour and size. */
export interface NewVariant {
  sku: string;
  colorName: string | null;
  colorCode: string | null;
  size: string | null;
  mrp: number;
  /** Places in the list of pictures, the main one first. */
  images: number[];
}
