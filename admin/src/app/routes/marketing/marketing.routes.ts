import { Routes } from '@angular/router';
import { needs } from '@core/guards';
import { Tabs, toFirstTab } from '@shared/tabs';
import { TABS } from './tabs';

export const routes: Routes = [
  {
    path: '',
    component: Tabs,
    data: { tabs: TABS, label: 'menu.marketing' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: toFirstTab(TABS) },
      {
        path: 'coupons',
        title: 'coupon.title',
        canActivate: [needs('vouchers.manage')],
        loadComponent: () => import('./coupons').then(m => m.Coupons),
      },
      {
        path: 'offers',
        title: 'offer.title',
        canActivate: [needs('vouchers.manage')],
        loadComponent: () => import('./offers').then(m => m.Offers),
      },
      {
        path: 'combos',
        title: 'combo.title',
        canActivate: [needs('combos.manage')],
        loadComponent: () => import('./combos').then(m => m.Combos),
      },
      {
        path: 'campaigns',
        title: 'campaign.title',
        canActivate: [needs('campaigns.manage')],
        loadComponent: () => import('./campaigns').then(m => m.Campaigns),
      },
    ],
  },
];
