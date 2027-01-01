import { Receipt } from './accounts.api';
import { wrongWith } from './receipts';

const receipt = (received: number, charge = 0) => ({ received, charge }) as Receipt;

describe('wrongWith', () => {
  it('lets the received money and the charge make up what is open, or less', () => {
    expect(wrongWith(receipt(480, 20), 500)).toBeNull();
    expect(wrongWith(receipt(300), 500)).toBeNull();
  });

  it('refuses more than is open, and nothing at all', () => {
    expect(wrongWith(receipt(490, 20), 500)).toBe('money.too_much');
    expect(wrongWith(receipt(0), 500)).toBe('money.no_amount');
  });

  it('lets takings that were all paid back be settled with nothing', () => {
    expect(wrongWith(receipt(0), 0)).toBeNull();
  });
});
