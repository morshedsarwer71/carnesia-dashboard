import { Routes } from '@angular/router';
import { needs } from '@core/guards';
import { Tab, Tabs, toFirstTab } from '@shared/tabs';

const TABS: Tab[] = [
  { path: 'sales', name: 'report.sales_title', permissions: ['reports.revenue'] },
  { path: 'stock', name: 'report.stock_title', permissions: ['reports.stock'] },
];

export const routes: Routes = [
  {
    path: '',
    component: Tabs,
    data: { tabs: TABS, label: 'menu.reports' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: toFirstTab(TABS) },
      {
        path: 'sales',
        title: 'report.sales_title',
        canActivate: [needs('reports.revenue')],
        loadComponent: () => import('./sales-report').then(m => m.SalesReportPage),
      },
      {
        path: 'stock',
        title: 'report.stock_title',
        canActivate: [needs('reports.stock')],
        loadComponent: () => import('./stock-report').then(m => m.StockReportPage),
      },
    ],
  },
];
