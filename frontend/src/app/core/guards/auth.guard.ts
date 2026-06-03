import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { toObservable } from '@angular/core/rxjs-interop';
import { map, skipWhile, take } from 'rxjs';
import { Observable } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = (): Observable<boolean | UrlTree> => {
  const authService = inject(AuthService);
  const router = inject(Router);
  return toObservable(authService.user).pipe(
    skipWhile(() => authService.loading()),
    take(1),
    map((user) => (user ? true : router.createUrlTree(['/login'])))
  );
};
