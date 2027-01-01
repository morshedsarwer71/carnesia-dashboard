import { Routes } from '@angular/router';
import { adminOnly, needs } from '@core/guards';
import { Tab, Tabs, toFirstTab } from '@shared/tabs';

const TABS: Tab[] = [
  { path: 'list', name: 'parcel.title', permissions: ['parcels.view'] },
  { path: 'money', name: 'parcel.money', permissions: ['parcels.money'] },
  { path: 'courier', name: 'parcel.courier', permissions: [], adminOnly: true },
];

export const routes: Routes = [
  {
    path: 'list/:id',
    title: 'parcel.one',
    canActivate: [needs('parcels.view')],
    loadComponent: () => import('./parcel').then(m => m.ParcelPage),
  },
  {
    path: 'money/:id',
    title: 'parcel.invoice',
    canActivate: [needs('parcels.money')],
    loadComponent: () => import('./bill').then(m => m.BillPage),
  },
  {
    path: '',
    component: Tabs,
    data: { tabs: TABS, label: 'menu.parcels' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: toFirstTab(TABS) },
      {
        path: 'list',
        title: 'parcel.title',
        canActivate: [needs('parcels.view')],
        loadComponent: () => import('./parcel-list').then(m => m.ParcelList),
      },
      {
        path: 'money',
        title: 'parcel.money',
        canActivate: [needs('parcels.money')],
        loadComponent: () => import('./parcel-money').then(m => m.ParcelMoney),
      },
      {
        path: 'courier',
        title: 'parcel.courier',
        canActivate: [adminOnly],
        loadComponent: () => import('./courier-account').then(m => m.CourierAccount),
      },
    ],
  },
];
