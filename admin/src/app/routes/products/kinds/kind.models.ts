/** As the API numbers them. */
export enum DetailType {
  Text,
  LongText,
  Number,
  Choice,
  YesNo,
  Day,
}
export const DETAIL_TYPES = [0, 1, 2, 3, 4, 5] as DetailType[];

export interface ProductField {
  /** Products keep their values under it. Missing for a new field. */
  key?: string;
  name: string;
  type: DetailType;
  unit: string | null;
  choices: string[];
  required: boolean;
  onWebsite: boolean;
}

export interface ProductKind {
  id: number;
  name: string;
  fields: ProductField[];
  products: number;
}

export type Values = Record<string, string>;

const isNumber = (text: string) => /^-?\d+(\.\d+)?$/.test(text);

/** The keys of the fields that still need something, or something else. */
export function wrongFields(fields: ProductField[], values: Values): string[] {
  return fields
    .filter(({ key, type, required }) => {
      const value = (values[key!] ?? '').trim();
      return value ? type === DetailType.Number && !isNumber(value) : required;
    })
    .map(x => x.key!);
}

type Short = [name: string, type?: DetailType, more?: string | string[], required?: true];

const field = ([name, type = DetailType.Text, more, required]: Short): ProductField => ({
  name,
  type,
  unit: typeof more === 'string' ? more : null,
  choices: Array.isArray(more) ? more : [],
  required: !!required,
  onWebsite: true,
});

const { Number: Num, Choice, YesNo, LongText } = DetailType;

/** What a merchant can start from. Each can be changed before it is saved. */
export const EXAMPLES: Record<string, ProductField[]> = (() => {
  const all: Record<string, Short[]> = {
    'Clothing': [
      ['Fabric', undefined, undefined, true],
      ['For', Choice, ['Men', 'Women', 'Boys', 'Girls', 'Unisex'], true],
      ['Fit', Choice, ['Regular', 'Slim', 'Loose']],
      ['Sleeve', Choice, ['Full', 'Half', 'None']],
      ['How to wash', LongText],
    ],
    'Book': [
      ['Author', undefined, undefined, true],
      ['Publisher'],
      ['ISBN'],
      ['Edition'],
      ['Pages', Num],
      ['Language', Choice, ['Bangla', 'English', 'Arabic']],
      ['Cover', Choice, ['Hard', 'Paper']],
    ],
    'Mobile phone': [
      ['Model', undefined, undefined, true],
      ['RAM', Num, 'GB', true],
      ['Storage', Num, 'GB', true],
      ['Display', Num, 'inch'],
      ['Battery', Num, 'mAh'],
      ['Processor'],
      ['Camera'],
      ['5G', YesNo],
      ['In the box', LongText],
    ],
    'Electronics': [
      ['Model', undefined, undefined, true],
      ['Power', Num, 'W'],
      ['Voltage'],
      ['In the box', LongText],
    ],
    'Medicine': [
      ['Generic name', undefined, undefined, true],
      ['Strength', undefined, undefined, true],
      ['Form', Choice, ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Cream', 'Drop'], true],
      ['Company'],
      ['Needs a prescription', YesNo],
    ],
    'Cosmetics': [
      ['Skin type', Choice, ['All', 'Dry', 'Oily', 'Combination', 'Sensitive']],
      ['Ingredients', LongText],
      ['How to use', LongText],
    ],
    'Grocery': [['Ingredients', LongText], ['How to store'], ['Halal', YesNo], ['Organic', YesNo]],
    'Furniture': [
      ['Material', undefined, undefined, true],
      ['Length', Num, 'inch'],
      ['Width', Num, 'inch'],
      ['Height', Num, 'inch'],
      ['Comes assembled', YesNo],
    ],
  };
  return Object.fromEntries(Object.entries(all).map(([name, x]) => [name, x.map(field)]));
})();

export const emptyField = (): ProductField => field(['']);
