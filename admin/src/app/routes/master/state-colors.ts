import { MerchantState } from '@shared/merchant-plan';

export const STATE_COLORS: Record<MerchantState, string> = {
  waiting: 'var(--c2)',
  active: 'var(--c4)',
  off: 'var(--c3)',
};
