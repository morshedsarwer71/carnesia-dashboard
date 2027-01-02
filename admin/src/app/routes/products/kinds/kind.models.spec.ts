import { DetailType, EXAMPLES, emptyField, wrongFields } from './kind.models';

describe('wrongFields', () => {
  const fields = [
    { ...emptyField(), key: 'a', required: true },
    { ...emptyField(), key: 'b', type: DetailType.Number },
  ];

  it('names what is missing and what is no number', () => {
    expect(wrongFields(fields, { a: ' ', b: '4 GB' })).toEqual(['a', 'b']);
    expect(wrongFields(fields, { a: 'x' })).toEqual([]);
    expect(wrongFields(fields, { a: 'x', b: '6.5' })).toEqual([]);
  });
});

it('gives every choice of the examples something to choose from', () => {
  for (const fields of Object.values(EXAMPLES))
    for (const x of fields) expect(x.choices.length > 0).toBe(x.type === DetailType.Choice);
});
