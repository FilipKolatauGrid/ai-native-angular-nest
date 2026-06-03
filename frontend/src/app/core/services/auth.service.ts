import { Injectable, signal, computed } from '@angular/core';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import type { Auth, User } from 'firebase/auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth: Auth = getAuth();
  private readonly _user = signal<User | null>(null);
  private readonly _loading = signal(true);

  readonly user = this._user.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly authenticated = computed(() => !!this._user());

  constructor() {
    onAuthStateChanged(
      this.auth,
      (user) => {
        this._user.set(user);
        this._loading.set(false);
      },
      (err) => {
        console.error('Firebase auth error:', err);
        this._user.set(null);
        this._loading.set(false);
      }
    );
  }

  signIn(): Promise<void> {
    const provider = new GoogleAuthProvider();
    return signInWithPopup(this.auth, provider).then(() => undefined);
  }

  signOut(): Promise<void> {
    return signOut(this.auth);
  }

  async getIdToken(): Promise<string | null> {
    const currentUser = this.auth.currentUser;
    if (!currentUser) {
      return null;
    }
    return currentUser.getIdToken();
  }
}
