import { Routes } from '@angular/router';
import { needs } from '@core/guards';
import { Tab, Tabs, toFirstTab } from '@shared/tabs';

const TABS: Tab[] = [
  { path: 'collect', name: 'money.collect', permissions: ['accounting.receive'] },
  { path: 'settlements', name: 'money.settlements', permissions: ['accounting.receive'] },
  { path: 'vendors', name: 'money.vendors', permissions: ['vendor-payments.view'] },
  { path: 'banks', name: 'money.banks', permissions: ['banks.manage'] },
  { path: 'stores', name: 'store.title', permissions: ['stores.edit', 'stores.vat.manage'] },
];

export const routes: Routes = [
  {
    path: 'collect/:source/:id',
    title: 'money.collect',
    canActivate: [needs('accounting.receive')],
    loadComponent: () => import('./open-money').then(m => m.OpenMoney),
  },
  {
    path: 'settlements/:code',
    title: 'money.settlement',
    canActivate: [needs('accounting.receive')],
    loadComponent: () => import('./settlement').then(m => m.Settlement),
  },
  {
    path: 'vendors/:id',
    title: 'money.vendors',
    canActivate: [needs('vendor-payments.view')],
    loadComponent: () => import('./vendor-account').then(m => m.VendorAccountPage),
  },
  {
    path: '',
    component: Tabs,
    data: { tabs: TABS, label: 'menu.accounts' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: toFirstTab(TABS) },
      {
        path: 'collect',
        title: 'money.collect',
        canActivate: [needs('accounting.receive')],
        loadComponent: () => import('./collect').then(m => m.Collect),
      },
      {
        path: 'settlements',
        title: 'money.settlements',
        canActivate: [needs('accounting.receive')],
        loadComponent: () => import('./settlement-list').then(m => m.SettlementList),
      },
      {
        path: 'vendors',
        title: 'money.vendors',
        canActivate: [needs('vendor-payments.view')],
        loadComponent: () => import('./vendor-balances').then(m => m.VendorBalances),
      },
      {
        path: 'banks',
        title: 'money.banks',
        canActivate: [needs('banks.manage')],
        loadComponent: () => import('./bank-lists').then(m => m.BankLists),
      },
      {
        path: 'stores',
        title: 'store.title',
        canActivate: [needs('stores.edit', 'stores.vat.manage')],
        loadComponent: () => import('./store-list').then(m => m.StoreList),
      },
    ],
  },
];
