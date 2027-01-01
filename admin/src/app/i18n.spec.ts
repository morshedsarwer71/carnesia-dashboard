import bn from '../../public/i18n/bn.json';
import en from '../../public/i18n/en.json';

interface Texts {
  [key: string]: string | Texts;
}

const keys = (texts: Texts, before = ''): string[] =>
  Object.entries(texts).flatMap(([key, value]) =>
    typeof value === 'string' ? before + key : keys(value, `${before}${key}.`)
  );

it('has every text in both languages', () => {
  expect(keys(bn).sort()).toEqual(keys(en).sort());
});
