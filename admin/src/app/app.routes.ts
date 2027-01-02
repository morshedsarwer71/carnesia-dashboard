import { Routes } from '@angular/router';
import { adminOnly, loggedIn, loggedOut, masterOnly, needs } from '@core/guards';

export const routes: Routes = [
  {
    path: 'login',
    title: 'login.title',
    canActivate: [loggedOut],
    loadComponent: () => import('./routes/login/login').then(m => m.Login),
  },
  {
    path: 'sign-up',
    title: 'sign_up.title',
    canActivate: [loggedOut],
    loadComponent: () => import('./routes/sign-up/sign-up').then(m => m.SignUp),
  },
  {
    path: 'print/labels/:code',
    title: 'label.title',
    canActivate: [loggedIn, needs('purchase-orders.view')],
    loadComponent: () => import('./routes/warehouse/labels/labels').then(m => m.Labels),
  },
  {
    path: 'print/purchases/:code',
    title: 'purchase.one',
    canActivate: [loggedIn, needs('purchase-orders.view')],
    loadComponent: () =>
      import('./routes/warehouse/purchases/purchase-print').then(m => m.PurchasePrint),
  },
  {
    path: 'print/stock-labels/:product',
    title: 'label.title',
    canActivate: [loggedIn, needs('labels.manage')],
    loadComponent: () => import('./routes/warehouse/labels/labels').then(m => m.Labels),
  },
  {
    path: 'print/invoices/:kind/:code',
    title: 'invoice.title',
    canActivate: [loggedIn, needs('orders.view')],
    loadComponent: () => import('./routes/orders/invoices/invoices').then(m => m.Invoices),
  },
  {
    path: 'print/parcels',
    title: 'parcel.labels',
    canActivate: [loggedIn, needs('parcels.view')],
    loadComponent: () => import('./routes/parcels/parcel-labels').then(m => m.ParcelLabels),
  },
  {
    path: 'print/receipt/:code',
    title: 'pos.receipt',
    canActivate: [loggedIn, needs('pos.view')],
    loadComponent: () => import('./routes/pos/receipt/receipt').then(m => m.Receipt),
  },
  {
    path: '',
    canActivate: [loggedIn],
    loadComponent: () => import('@theme/admin-layout/admin-layout').then(m => m.AdminLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'home' },
      {
        path: 'home',
        title: 'menu.dashboard',
        loadComponent: () => import('./routes/home/home').then(m => m.Home),
      },
      {
        path: 'profile',
        title: 'profile.title',
        loadComponent: () => import('./routes/profile/profile').then(m => m.Profile),
      },
      {
        path: 'pos',
        canActivate: [needs('pos.sell', 'pos.orders.view')],
        loadChildren: () => import('./routes/pos/pos.routes').then(m => m.routes),
      },
      {
        path: 'shop-info',
        title: 'shop_info.title',
        canActivate: [adminOnly],
        loadComponent: () => import('./routes/shop-info/shop-info').then(m => m.ShopInfo),
      },
      {
        path: 'print-settings',
        canActivate: [adminOnly],
        loadChildren: () =>
          import('./routes/print-settings/print-settings.routes').then(m => m.routes),
      },
      {
        path: 'label-settings',
        title: 'labels.title',
        canActivate: [adminOnly],
        loadComponent: () =>
          import('./routes/label-settings/label-settings').then(m => m.LabelSettings),
      },
      {
        path: 'pos-settings',
        canActivate: [adminOnly],
        loadChildren: () => import('./routes/pos-settings/pos-settings.routes').then(m => m.routes),
      },
      {
        path: 'approval-settings',
        canActivate: [adminOnly],
        loadChildren: () =>
          import('./routes/approval-settings/approval-settings.routes').then(m => m.routes),
      },
      {
        path: 'backup',
        title: 'backup.title',
        canActivate: [masterOnly],
        loadComponent: () => import('./routes/backup/backup').then(m => m.Backup),
      },
      {
        path: 'master',
        canActivate: [masterOnly],
        loadChildren: () => import('./routes/master/master.routes').then(m => m.routes),
      },
      {
        path: 'staff',
        canActivate: [needs('users.manage')],
        loadChildren: () => import('./routes/staff/staff.routes').then(m => m.routes),
      },
      {
        path: 'products',
        canActivate: [
          needs('products.manage', 'categories.manage', 'brands.edit', 'products.price.approve'),
        ],
        loadChildren: () => import('./routes/products/products.routes').then(m => m.routes),
      },
      {
        path: 'customers',
        canActivate: [needs('customers.view')],
        loadChildren: () => import('./routes/customers/customers.routes').then(m => m.routes),
      },
      {
        path: 'deliveries',
        canActivate: [needs('orders.dispatch', 'deliveries.own')],
        loadChildren: () => import('./routes/deliveries/deliveries.routes').then(m => m.routes),
      },
      {
        path: 'parcels',
        canActivate: [needs('parcels.view', 'parcels.money')],
        loadChildren: () => import('./routes/parcels/parcels.routes').then(m => m.routes),
      },
      {
        path: 'support',
        canActivate: [needs('support.answer', 'support.manage')],
        loadChildren: () => import('./routes/support/support.routes').then(m => m.routes),
      },
      {
        path: 'marketing',
        canActivate: [needs('vouchers.manage', 'combos.manage', 'campaigns.manage')],
        loadChildren: () => import('./routes/marketing/marketing.routes').then(m => m.routes),
      },
      {
        path: 'website',
        canActivate: [
          needs('website.manage', 'website.home.edit', 'website.banners.edit', 'blog.manage'),
        ],
        loadChildren: () => import('./routes/website/website.routes').then(m => m.routes),
      },
      {
        path: 'warehouse',
        canActivate: [needs('bins.lookup', 'purchase-orders.view', 'vendors.list')],
        loadChildren: () => import('./routes/warehouse/warehouse.routes').then(m => m.routes),
      },
      {
        path: 'orders',
        canActivate: [needs('orders.view')],
        loadChildren: () => import('./routes/orders/orders.routes').then(m => m.routes),
      },
      {
        path: 'accounts',
        canActivate: [
          needs('accounting.receive', 'banks.manage', 'vendor-payments.view', 'stores.vat.manage'),
        ],
        loadChildren: () => import('./routes/accounts/accounts.routes').then(m => m.routes),
      },
      {
        path: 'reports',
        canActivate: [needs('reports.revenue', 'reports.stock')],
        loadChildren: () => import('./routes/reports/reports.routes').then(m => m.routes),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
