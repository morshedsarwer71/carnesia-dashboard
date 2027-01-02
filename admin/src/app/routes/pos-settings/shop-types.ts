import { PosRules } from './pos-settings.models';

/** What most shops of a kind need. It only fills in the page, and everything can be changed there. */
export const SHOP_TYPES: Record<string, (now: PosRules) => Partial<PosRules>> = {
  grocery: now => ({
    ...plain,
    looseSale: true,
    blocksExpired: true,
    returnDays: 3,
    ...onCredit(now),
  }),
  pharmacy: now => ({
    ...plain,
    looseSale: true,
    blocksExpired: true,
    returnDays: 7,
    ...onCredit(now),
  }),
  clothing: () => ({ ...plain, exchange: true, exchangeDays: 7, noMoneyBack: true }),
  electronics: () => ({
    ...plain,
    warranty: true,
    returnDays: 3,
    exchange: true,
    exchangeDays: 7,
  }),
  cosmetics: () => ({
    ...plain,
    blocksExpired: true,
    returnDays: 3,
    exchange: true,
    exchangeDays: 7,
  }),
  hardware: now => ({
    ...plain,
    looseSale: true,
    warranty: true,
    returnDays: 7,
    exchange: true,
    exchangeDays: 7,
    ...onCredit(now),
  }),
};

const plain = {
  looseSale: false,
  blocksExpired: false,
  returnDays: null,
  exchange: false,
  exchangeDays: null,
  noMoneyBack: false,
  warranty: false,
  creditSale: false,
} satisfies Partial<PosRules>;

/** Nobody can buy on credit while the limit is 0. */
const onCredit = ({ creditLimit }: PosRules) => ({
  creditSale: true,
  creditLimit: creditLimit || 2000,
});
