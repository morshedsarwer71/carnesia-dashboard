import { Routes } from '@angular/router';
import { loggedIn, loggedOut, needs } from '@core/guards';
import { COMING_SOON } from '@core/menu';

export const routes: Routes = [
  {
    path: 'login',
    title: 'login.title',
    canActivate: [loggedOut],
    loadComponent: () => import('./routes/login/login').then(m => m.Login),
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
        path: 'products',
        canActivate: [needs('products.manage')],
        loadChildren: () => import('./routes/products/products.routes').then(m => m.routes),
      },
      ...COMING_SOON.map(item => ({
        path: item.route.slice(1),
        title: `menu.${item.name}`,
        canActivate: [needs(...item.permissions)],
        loadComponent: () => import('./routes/soon/soon').then(m => m.Soon),
      })),
    ],
  },
  { path: '**', redirectTo: '' },
];
