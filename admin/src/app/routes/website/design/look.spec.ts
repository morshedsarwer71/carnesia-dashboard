import {
  COLOR_SETS,
  SiteLook,
  contrast,
  hardToRead,
  missingIn,
  moved,
  on,
  withoutEmpty,
} from './look';

describe('The look of a website', () => {
  it('has ready colours that can all be read', () => {
    for (const one of COLOR_SETS)
      expect([one.name, hardToRead(one.colors)]).toEqual([one.name, []]);
    expect(
      hardToRead({ ...COLOR_SETS[0].colors, textColor: '#eeeeee', brandColor: '#ffff00' })
    ).toEqual(['design.weak_text', 'design.weak_brand']);
  });

  it('writes on a colour so that it can be read', () => {
    expect([on('#ffe066'), on('#1456c8'), on('#d6157f')]).toEqual([
      '#111111',
      '#ffffff',
      '#ffffff',
    ]);
    for (const { colors } of COLOR_SETS)
      expect(contrast(on(colors.brandColor), colors.brandColor)).toBeGreaterThan(4.5);
  });

  it('moves a line within the list only', () => {
    expect(moved(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moved(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
  });

  it('sends empty fields as null', () => {
    expect(withoutEmpty({ a: ' ', b: [{ c: '' }], d: 0, e: 'x' })).toEqual({
      a: null,
      b: [{ c: null }],
      d: 0,
      e: 'x',
    });
  });

  it('says what is missing before it is sent', () => {
    const look = {
      name: 'Shop',
      menu: [],
      social: [],
      footerColumns: [],
      productNotes: [],
      blocks: [],
    };
    const check = (part: object) => missingIn({ ...look, ...part } as unknown as SiteLook);
    expect(check({})).toBe('');
    expect(check({ name: ' ' })).toBe('design.needs_name');
    expect(check({ menu: [{ name: 'Sale', link: '' }] })).toBe('design.needs_links');
    expect(check({ blocks: [{ kind: 'Products', sourceId: null }] })).toBe('design.needs_source');
  });
});
