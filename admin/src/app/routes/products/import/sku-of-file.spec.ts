import { skusOf } from './sku-of-file';

describe('skusOf', () => {
  it('reads the SKU from the name of a file', () => {
    expect(skusOf('TS-RED-M.jpg')).toEqual(['TS-RED-M']);
    expect(skusOf('TS-RED-M_2.jpg')).toEqual(['TS-RED-M_2', 'TS-RED-M']);
    expect(skusOf('TS-RED-M (3).png')).toEqual(['TS-RED-M (3)', 'TS-RED-M']);
    expect(skusOf('SHOE-42.webp')).toEqual(['SHOE-42']);
    expect(skusOf('a.b.jpg')).toEqual(['a.b']);
  });
});
