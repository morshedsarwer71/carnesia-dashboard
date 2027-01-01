import {
  HttpContextToken,
  HttpErrorResponse,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { APP_CONFIG } from './config';
import { MessageService, problemOf } from './message.service';

/** Set it on a request whose page shows the error itself. */
export const SHOWS_OWN_ERROR = new HttpContextToken(() => false);

const isApi = (req: HttpRequest<unknown>) => req.url.startsWith('/api/');

/** Shows and logs what went wrong, and leads to the login when the login has ended. */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApi(req)) return next(req);
  const auth = inject(AuthService);
  const router = inject(Router);
  const messages = inject(MessageService);

  return next(req).pipe(
    catchError((err: unknown) => {
      const status = err instanceof HttpErrorResponse ? err.status : undefined;
      const trace = err instanceof HttpErrorResponse ? problemOf(err)?.traceId : undefined;
      // Never the request itself: it can hold customers' data.
      console.error(`${req.method} ${req.url} failed`, { status, trace });
      if (!auth.hasSession) {
        void router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
      } else if (!req.context.get(SHOWS_OWN_ERROR)) {
        messages.error(err);
      }
      return throwError(() => err);
    })
  );
};

/** Adds the address of the API, the merchant and the login. A refused token is renewed once. */
export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApi(req)) return next(req);
  const config = inject(APP_CONFIG);
  const auth = inject(AuthService);

  const send = (token: string) => sendWith(token, req, next, config.apiUrl, config.merchant);

  return from(auth.token()).pipe(
    switchMap(token =>
      send(token).pipe(
        catchError((err: HttpErrorResponse) =>
          err.status === 401 ? from(auth.renew(token)).pipe(switchMap(send)) : throwError(() => err)
        )
      )
    )
  );
};

function sendWith(
  token: string,
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
  apiUrl: string,
  merchant: string
) {
  return next(
    req.clone({
      url: apiUrl + req.url,
      setHeaders: {
        Authorization: `Bearer ${token}`,
        ...(merchant && { 'X-Merchant': merchant }),
      },
    })
  );
}
