import { Routes } from '@angular/router';
import { needs } from '@core/guards';
import { askBeforeLeaving } from '@shared/ask-before-leaving';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'menu.orders',
    loadComponent: () => import('./order-list/order-list').then(m => m.OrderList),
  },
  {
    path: 'areas',
    title: 'area.title',
    loadComponent: () => import('./areas/area-list').then(m => m.AreaList),
  },
  {
    path: 'new',
    title: 'order.add',
    canActivate: [needs('orders.place')],
    canDeactivate: [askBeforeLeaving],
    loadComponent: () => import('./order-form/order-form').then(m => m.OrderForm),
  },
  {
    path: ':code/change',
    title: 'order.change',
    canActivate: [needs('orders.edit')],
    canDeactivate: [askBeforeLeaving],
    loadComponent: () => import('./order-form/order-form').then(m => m.OrderForm),
  },
  {
    path: ':code',
    title: 'order.one',
    loadComponent: () => import('./order/order').then(m => m.Order),
  },
];
