import { Routes } from '@angular/router';
import { needs } from '@core/guards';
import { askBeforeLeaving } from '@shared/ask-before-leaving';
import { Tabs, toFirstTab } from '@shared/tabs';
import { TABS } from './tabs';

export const routes: Routes = [
  {
    path: 'new',
    title: 'product.add',
    canActivate: [needs('products.manage')],
    canDeactivate: [askBeforeLeaving],
    loadComponent: () => import('./product-form/product-form').then(m => m.ProductForm),
  },
  {
    path: '',
    component: Tabs,
    data: { tabs: TABS, label: 'menu.products' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: toFirstTab(TABS) },
      {
        path: 'list',
        title: 'menu.products',
        canActivate: [needs('products.manage')],
        loadComponent: () => import('./product-list/product-list').then(m => m.ProductList),
      },
      {
        path: 'categories',
        title: 'category.title',
        canActivate: [needs('categories.manage')],
        loadComponent: () => import('./categories/category-list').then(m => m.CategoryList),
      },
      {
        path: 'kinds',
        title: 'kind.title',
        canActivate: [needs('products.manage'), needs('categories.manage')],
        loadComponent: () => import('./kinds/kind-list').then(m => m.KindList),
      },
      {
        path: 'brands',
        title: 'brand.title',
        canActivate: [needs('brands.edit')],
        loadComponent: () => import('./brands/brand-list').then(m => m.BrandList),
      },
      {
        path: 'prices',
        title: 'price.title',
        canActivate: [needs('products.price.approve')],
        loadComponent: () => import('./prices/price-list').then(m => m.PriceList),
      },
      {
        path: 'import',
        title: 'import.title',
        canActivate: [needs('products.manage')],
        loadComponent: () => import('./import/product-import').then(m => m.ProductImport),
      },
      {
        path: 'pictures',
        title: 'product.many_pictures',
        canActivate: [needs('products.manage')],
        canDeactivate: [askBeforeLeaving],
        loadComponent: () => import('./import/picture-import').then(m => m.PictureImport),
      },
    ],
  },
  {
    path: ':id',
    title: 'product.edit',
    canActivate: [needs('products.manage')],
    canDeactivate: [askBeforeLeaving],
    loadComponent: () => import('./product-form/product-form').then(m => m.ProductForm),
  },
];
