import { Routes } from '@angular/router';
import { adminOnly, needs } from '@core/guards';
import { Tab, Tabs, toFirstTab } from '@shared/tabs';

const TABS: Tab[] = [
  { path: 'chats', name: 'support.chats', permissions: ['support.answer', 'support.manage'] },
  { path: 'agents', name: 'support.agents', permissions: ['support.manage'] },
  { path: 'channels', name: 'support.channels', permissions: [], adminOnly: true },
];

export const routes: Routes = [
  {
    path: '',
    component: Tabs,
    data: { tabs: TABS, label: 'menu.support' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: toFirstTab(TABS) },
      {
        path: 'chats',
        title: 'support.chats',
        loadComponent: () => import('./inbox').then(m => m.Inbox),
      },
      {
        path: 'agents',
        title: 'support.agents',
        canActivate: [needs('support.manage')],
        loadComponent: () => import('./agents').then(m => m.Agents),
      },
      {
        path: 'channels',
        title: 'support.channels',
        canActivate: [adminOnly],
        loadComponent: () => import('./channels').then(m => m.ChannelsPage),
      },
    ],
  },
];
