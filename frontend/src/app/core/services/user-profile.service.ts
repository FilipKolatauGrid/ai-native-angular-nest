import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { switchMap, catchError, of } from 'rxjs';
import { toSignal, toObservable } from '@angular/core/rxjs-interop';
import { Signal } from '@angular/core';
import { AuthService } from './auth.service';
import { UserProfile } from '../models/user.model';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class UserProfileService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);

  private readonly profile$ = toObservable(this.authService.user).pipe(
    switchMap((user) =>
      user
        ? this.http.get<UserProfile>(`${environment.apiBaseUrl}/api/users/me`)
        : of(null)
    ),
    catchError(() => of(null))
  );

  readonly profile: Signal<UserProfile | null> = toSignal(this.profile$, {
    initialValue: null,
  });
}
