import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { needs } from '@core/guards';

export const routes: Routes = [
  {
    path: 'bills/:code',
    title: 'bill.one',
    canActivate: [needs('pos.view')],
    loadComponent: () => import('./bills/bill').then(m => m.BillPage),
  },
  {
    path: 'dues/:id',
    title: 'due.title',
    canActivate: [needs('pos.view')],
    loadComponent: () => import('./dues/due').then(m => m.DuePage),
  },
  {
    path: '',
    loadComponent: () => import('./pos').then(m => m.Pos),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: () => (inject(AuthService).can('pos.sell') ? 'sell' : 'bills'),
      },
      {
        path: 'sell',
        title: 'menu.pos',
        canActivate: [needs('pos.sell')],
        loadComponent: () => import('./till/till').then(m => m.Till),
      },
      {
        path: 'bills',
        title: 'bill.title',
        canActivate: [needs('pos.orders.view')],
        loadComponent: () => import('./bills/bill-list').then(m => m.BillList),
      },
      {
        path: 'dues',
        title: 'due.title',
        canActivate: [needs('pos.orders.view')],
        loadComponent: () => import('./dues/due-list').then(m => m.DueList),
      },
      {
        path: 'warranty',
        title: 'warranty.title',
        canActivate: [needs('pos.view')],
        loadComponent: () => import('./bills/warranty').then(m => m.Warranty),
      },
    ],
  },
];
