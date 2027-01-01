import { Routes } from '@angular/router';
import { askBeforeLeaving } from '@shared/ask-before-leaving';
import { PosSettings } from './pos-settings';

export const routes: Routes = [
  {
    path: '',
    title: 'till.title',
    canDeactivate: [askBeforeLeaving],
    component: PosSettings,
  },
];
