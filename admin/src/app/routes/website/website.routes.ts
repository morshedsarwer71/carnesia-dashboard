import { Routes } from '@angular/router';
import { needs } from '@core/guards';
import { askBeforeLeaving } from '@shared/ask-before-leaving';
import { Tab, Tabs, toFirstTab } from '@shared/tabs';

const SITE = ['website.manage', 'website.home.edit', 'website.banners.edit'];

const TABS: Tab[] = [
  { path: 'banners', name: 'site.banners', permissions: SITE },
  { path: 'sections', name: 'site.sections', permissions: SITE },
  { path: 'bunches', name: 'site.bunches', permissions: ['website.manage'] },
  { path: 'blog', name: 'site.blog', permissions: ['blog.manage'] },
];

export const routes: Routes = [
  {
    path: 'banners/:key',
    title: 'site.banners',
    canActivate: [needs(...SITE)],
    loadComponent: () => import('./entries').then(m => m.Entries),
  },
  {
    path: 'sections/:kind/:id',
    title: 'site.section',
    canActivate: [needs(...SITE)],
    canDeactivate: [askBeforeLeaving],
    loadComponent: () => import('./section-form').then(m => m.SectionForm),
  },
  {
    path: 'blog/:id',
    title: 'site.post',
    canActivate: [needs('blog.manage')],
    canDeactivate: [askBeforeLeaving],
    loadComponent: () => import('./post-form').then(m => m.PostForm),
  },
  {
    path: '',
    component: Tabs,
    data: { tabs: TABS, label: 'menu.website' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: toFirstTab(TABS) },
      {
        path: 'banners',
        title: 'site.banners',
        canActivate: [needs(...SITE)],
        loadComponent: () => import('./places').then(m => m.Places),
      },
      {
        path: 'sections',
        title: 'site.sections',
        canActivate: [needs(...SITE)],
        loadComponent: () => import('./sections').then(m => m.Sections),
      },
      {
        path: 'bunches',
        title: 'site.bunches',
        canActivate: [needs('website.manage')],
        loadComponent: () => import('./bunches').then(m => m.Bunches),
      },
      {
        path: 'blog',
        title: 'site.blog',
        canActivate: [needs('blog.manage')],
        loadComponent: () => import('./blog').then(m => m.Blog),
      },
    ],
  },
];
