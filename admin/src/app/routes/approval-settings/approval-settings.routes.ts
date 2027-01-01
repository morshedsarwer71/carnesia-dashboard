import { Routes } from '@angular/router';
import { askBeforeLeaving } from '@shared/ask-before-leaving';
import { ApprovalSettings } from './approval-settings';

export const routes: Routes = [
  {
    path: '',
    title: 'approval.title',
    canDeactivate: [askBeforeLeaving],
    component: ApprovalSettings,
  },
];
