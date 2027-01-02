import { NID, PHONE, SHOP_CODE, suggestCode } from './shop-code';

describe('opening a shop', () => {
  it('suggests a code from the name', () => {
    expect(suggestCode("Rahim's Store & Sons")).toBe('rahims-store-sons');
    expect(suggestCode('Café 21 ')).toBe('cafe-21');
    expect(suggestCode('রহিম স্টোর')).toBe('');
    expect(SHOP_CODE.test(suggestCode('A very long name of a shop, longer than it may be'))).toBe(
      true
    );
  });

  it('knows codes, phones and NID numbers as the API does', () => {
    for (const good of ['abc', 'rahim-store', '7up']) expect(SHOP_CODE.test(good)).toBe(true);
    for (const bad of ['ab', '-abc', 'a--b', 'Abc', 'a b', 'abc-'])
      expect(SHOP_CODE.test(bad)).toBe(false);
    for (const good of ['01712345678', '+880 1712-345678', '8801712345678'])
      expect(PHONE.test(good)).toBe(true);
    for (const bad of ['0171234567', '017123456789', '02712345678', 'abc'])
      expect(PHONE.test(bad)).toBe(false);
    for (const digits of [10, 13, 17]) expect(NID.test('1'.repeat(digits))).toBe(true);
    for (const digits of [9, 11, 12, 16, 18]) expect(NID.test('1'.repeat(digits))).toBe(false);
  });
});
