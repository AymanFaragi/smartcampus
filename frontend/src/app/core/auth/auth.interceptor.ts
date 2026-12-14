import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, tap, throwError } from 'rxjs';

import { ServiceStatus } from '../service-status';
import { Session } from './session';

const LOGIN_URL = '/api/auth/login';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const session = inject(Session);
  const router = inject(Router);
  const status = inject(ServiceStatus);

  const isApi = request.url.startsWith('/api/');
  const isLogin = request.url === LOGIN_URL;
  const token = session.currentToken();
  const outgoing =
    isApi && !isLogin && token
      ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : request;

  return next(outgoing).pipe(
    tap(() => {
      if (isApi) {
        status.unavailable.set(false);
      }
    }),
    catchError((error: unknown) => {
      if (isApi && error instanceof HttpErrorResponse) {
        if (error.status === 503) {
          status.unavailable.set(true);
        } else if (error.status === 401 && !isLogin && token) {
          session.clear();
          router.navigate(['/connexion'], { queryParams: { session: 'expiree' } });
        }
      }
      return throwError(() => error);
    }),
  );
};
