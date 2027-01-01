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
    path: 'pick-lists',
    title: 'pick.title',
    canActivate: [needs('orders.pack')],
    loadComponent: () => import('./pick-lists/pick-lists').then(m => m.PickLists),
  },
  {
    path: 'pick-lists/:code',
    title: 'pick.one',
    canActivate: [needs('orders.pack')],
    loadComponent: () => import('./pick-lists/pick-list').then(m => m.PickListPage),
  },
  {
    path: ':code/pack',
    title: 'pack.title',
    canActivate: [needs('orders.pack')],
    loadComponent: () => import('./packing/packing').then(m => m.Packing),
  },
  {
    path: ':code/return',
    title: 'back.title',
    canActivate: [needs('returns.manage')],
    loadComponent: () => import('./returns/return-form').then(m => m.ReturnForm),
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
