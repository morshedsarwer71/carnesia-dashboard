import { Routes } from '@angular/router';
import { askBeforeLeaving } from '@shared/ask-before-leaving';
import { PrintSettingsPage } from './print-settings';

export const routes: Routes = [
  {
    path: '',
    title: 'printing.title',
    canDeactivate: [askBeforeLeaving],
    component: PrintSettingsPage,
  },
];
