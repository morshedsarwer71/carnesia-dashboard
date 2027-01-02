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
    path: 'transfers/new',
    title: 'transfer.add',
    canActivate: [needs('transfers.create')],
    canDeactivate: [askBeforeLeaving],
    loadComponent: () => import('./transfers/transfer-form').then(m => m.TransferForm),
  },
  {
    path: 'transfers/:code/products',
    title: 'transfer.change',
    canActivate: [needs('transfers.edit')],
    canDeactivate: [askBeforeLeaving],
    loadComponent: () => import('./transfers/transfer-form').then(m => m.TransferForm),
  },
  {
    path: 'transfers/:code',
    title: 'transfer.one',
    canActivate: [needs('transfers.view')],
    loadComponent: () => import('./transfers/transfer').then(m => m.Transfer),
  },
  {
    path: 'vendor-returns/:code',
    title: 'vendor_return.one',
    canActivate: [needs('purchase-orders.view')],
    loadComponent: () => import('./vendor-returns/vendor-return').then(m => m.VendorReturn),
  },
  {
    path: 'counts/:code',
    title: 'count.one',
    canActivate: [needs('cycle-counts.scan')],
    loadComponent: () => import('./counts/count').then(m => m.Count),
  },
  {
    path: 'counts/:code/:binId',
    title: 'count.shelf',
    canActivate: [needs('cycle-counts.scan')],
    loadComponent: () => import('./counts/count-bin').then(m => m.CountBin),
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
        path: 'transfers',
        title: 'transfer.title',
        canActivate: [needs('transfers.view')],
        loadComponent: () => import('./transfers/transfer-list').then(m => m.TransferList),
      },
      {
        path: 'pieces',
        title: 'piece.title',
        canActivate: [needs('stock.scan')],
        loadComponent: () => import('./pieces/piece-desk').then(m => m.PieceDesk),
      },
      {
        path: 'open-packs',
        title: 'open_pack.title',
        canActivate: [needs('stock.scan')],
        loadComponent: () => import('./open-packs/open-packs').then(m => m.OpenPacks),
      },
      {
        path: 'counts',
        title: 'count.title',
        canActivate: [needs('cycle-counts.scan')],
        loadComponent: () => import('./counts/count-list').then(m => m.CountList),
      },
      {
        path: 'vendor-returns',
        title: 'vendor_return.title',
        canActivate: [needs('purchase-orders.view')],
        loadComponent: () =>
          import('./vendor-returns/vendor-return-list').then(m => m.VendorReturnList),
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
