import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const loggedIn: CanActivateFn = (_route, state) =>
  inject(AuthService).loggedIn() ||
  inject(Router).createUrlTree(['/login'], {
    queryParams: state.url === '/' ? {} : { returnUrl: state.url },
  });

export const loggedOut: CanActivateFn = () =>
  !inject(AuthService).loggedIn() || inject(Router).createUrlTree(['/']);

/** For the merchant's super admin. The API checks it again. */
export const adminOnly: CanActivateFn = () =>
  inject(AuthService).isAdmin() || inject(Router).createUrlTree(['/']);

/** For who runs the system. The API checks it again. */
export const masterOnly: CanActivateFn = () =>
  inject(AuthService).isMaster() || inject(Router).createUrlTree(['/']);

/** Keeps a page from those who hold none of these permissions. The API checks it again. */
export const needs =
  (...anyOf: string[]): CanActivateFn =>
  () =>
    inject(AuthService).can(...anyOf) || inject(Router).createUrlTree(['/']);
