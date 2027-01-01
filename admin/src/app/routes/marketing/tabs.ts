import { Tab } from '@shared/tabs';

export const TABS: Tab[] = [
  { path: 'coupons', name: 'coupon.title', permissions: ['vouchers.manage'] },
  { path: 'offers', name: 'offer.title', permissions: ['vouchers.manage'] },
  { path: 'combos', name: 'combo.title', permissions: ['combos.manage'] },
  { path: 'campaigns', name: 'campaign.title', permissions: ['campaigns.manage'] },
];
