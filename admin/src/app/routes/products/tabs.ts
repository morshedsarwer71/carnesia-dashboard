import { Tab } from '@shared/tabs';

export const TABS: Tab[] = [
  { path: 'list', name: 'menu.products', permissions: ['products.manage'] },
  { path: 'categories', name: 'category.title', permissions: ['categories.manage'] },
  { path: 'kinds', name: 'kind.title', permissions: ['products.manage', 'categories.manage'] },
  { path: 'brands', name: 'brand.title', permissions: ['brands.edit'] },
  { path: 'prices', name: 'price.title', permissions: ['products.price.approve'] },
  { path: 'import', name: 'import.title', permissions: ['products.manage'] },
  { path: 'pictures', name: 'product.many_pictures', permissions: ['products.manage'] },
];
