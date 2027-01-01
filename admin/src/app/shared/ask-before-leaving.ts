import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { Confirm } from '@shared/confirm';

export interface HasChanges {
  hasChanges(): boolean;
}

export const askBeforeLeaving: CanDeactivateFn<HasChanges> = page =>
  !page.hasChanges() ||
  !inject(AuthService).loggedIn() ||
  inject(Confirm).ask({ text: 'form.ask_leave', yes: 'form.leave' });
