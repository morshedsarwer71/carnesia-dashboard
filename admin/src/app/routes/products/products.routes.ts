import { Routes } from '@angular/router';
import { askBeforeLeaving } from './product-form/ask-before-leaving';

export const routes: Routes = [
  {
    path: '',
    title: 'menu.products',
    loadComponent: () => import('./product-list/product-list').then(m => m.ProductList),
  },
  {
    path: 'new',
    title: 'product.add',
    canDeactivate: [askBeforeLeaving],
    loadComponent: () => import('./product-form/product-form').then(m => m.ProductForm),
  },
  {
    path: ':id',
    title: 'product.edit',
    canDeactivate: [askBeforeLeaving],
    loadComponent: () => import('./product-form/product-form').then(m => m.ProductForm),
  },
];
