import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { needs } from '@core/guards';
import { askBeforeLeaving } from '@shared/ask-before-leaving';
import { TABS } from './tabs';

export const routes: Routes = [
  {
    path: 'purchases/new',
    title: 'purchase.add',
    canActivate: [needs('purchase-orders.create')],
    canDeactivate: [askBeforeLeaving],
    loadComponent: () => import('./purchases/purchase-form').then(m => m.PurchaseForm),
  },
  {
    path: 'purchases/:code',
    title: 'purchase.one',
    canActivate: [needs('purchase-orders.view')],
    loadComponent: () => import('./purchases/purchase').then(m => m.Purchase),
  },
  {
    path: '',
    loadComponent: () => import('./warehouse').then(m => m.Warehouse),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: () => {
          const auth = inject(AuthService);
          return TABS.find(x => auth.can(x.permission))?.path ?? '/';
        },
      },
      {
        path: 'stock',
        title: 'stock.title',
        canActivate: [needs('bins.lookup')],
        loadComponent: () => import('./stock/stock-list').then(m => m.StockList),
      },
      {
        path: 'bins',
        title: 'bin.title',
        canActivate: [needs('bins.lookup')],
        loadComponent: () => import('./bins/bin-list').then(m => m.BinList),
      },
      {
        path: 'purchases',
        title: 'purchase.title',
        canActivate: [needs('purchase-orders.view')],
        loadComponent: () => import('./purchases/purchase-list').then(m => m.PurchaseList),
      },
      {
        path: 'vendors',
        title: 'vendor.title',
        canActivate: [needs('vendors.list')],
        loadComponent: () => import('./vendors/vendor-list').then(m => m.VendorList),
      },
    ],
  },
];
