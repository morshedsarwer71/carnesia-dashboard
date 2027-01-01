import { Routes } from '@angular/router';
import { needs } from '@core/guards';
import { Tab, Tabs, toFirstTab } from '@shared/tabs';

const TABS: Tab[] = [
  { path: 'runs', name: 'run.title', permissions: ['orders.dispatch', 'deliveries.own'] },
  { path: 'couriers', name: 'courier.title', permissions: ['orders.dispatch'] },
];

export const routes: Routes = [
  {
    path: 'runs/:code',
    title: 'run.one',
    loadComponent: () => import('./run').then(m => m.Run),
  },
  {
    path: '',
    component: Tabs,
    data: { tabs: TABS, label: 'menu.deliveries' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: toFirstTab(TABS) },
      {
        path: 'runs',
        title: 'run.title',
        loadComponent: () => import('./run-list').then(m => m.RunList),
      },
      {
        path: 'couriers',
        title: 'courier.title',
        canActivate: [needs('orders.dispatch')],
        loadComponent: () => import('./courier-list').then(m => m.CourierList),
      },
    ],
  },
];
