import { Routes } from '@angular/router';
import { adminOnly } from '@core/guards';
import { askBeforeLeaving } from '@shared/ask-before-leaving';
import { Tab, Tabs } from '@shared/tabs';

const TABS: Tab[] = [
  { path: 'people', name: 'staff.people', permissions: ['users.manage'] },
  { path: 'roles', name: 'staff.roles', permissions: [], adminOnly: true },
];

export const routes: Routes = [
  {
    path: 'roles/:name',
    title: 'staff.role',
    canActivate: [adminOnly],
    canDeactivate: [askBeforeLeaving],
    loadComponent: () => import('./role-form').then(m => m.RoleForm),
  },
  {
    path: '',
    component: Tabs,
    data: { tabs: TABS, label: 'menu.staff' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'people' },
      {
        path: 'people',
        title: 'staff.people',
        loadComponent: () => import('./staff').then(m => m.Staff),
      },
      {
        path: 'roles',
        title: 'staff.roles',
        canActivate: [adminOnly],
        loadComponent: () => import('./roles').then(m => m.Roles),
      },
    ],
  },
];
