import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'menu.customers',
    loadComponent: () => import('./customer-list').then(m => m.CustomerList),
  },
  {
    path: ':id',
    title: 'menu.customers',
    loadComponent: () => import('./customer').then(m => m.CustomerPage),
  },
];
