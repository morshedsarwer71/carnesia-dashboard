import { Routes } from '@angular/router';
import { Tab, Tabs } from '@shared/tabs';

const TABS: Tab[] = [
  { path: 'merchants', name: 'master.merchants', permissions: [] },
  { path: 'bills', name: 'master.bills', permissions: [] },
  { path: 'terms', name: 'master.terms', permissions: [] },
];

export const routes: Routes = [
  {
    path: 'merchants/:id',
    title: 'master.merchant',
    loadComponent: () => import('./merchant').then(m => m.MerchantPage),
  },
  {
    path: '',
    component: Tabs,
    data: { tabs: TABS, label: 'menu.master' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'merchants' },
      {
        path: 'merchants',
        title: 'master.merchants',
        loadComponent: () => import('./merchant-list').then(m => m.MerchantListPage),
      },
      {
        path: 'bills',
        title: 'master.bills',
        loadComponent: () => import('./bill-list').then(m => m.BillListPage),
      },
      {
        path: 'terms',
        title: 'master.terms',
        loadComponent: () => import('./usual').then(m => m.UsualTermsPage),
      },
    ],
  },
];
