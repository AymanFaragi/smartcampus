import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Role } from './session';

/** Compte vu par l'administration. */
export interface Account {
  id: number;
  email: string;
  role: Role;
  active: boolean;
  failedAttempts: number;
  lockedUntil: string | null;
}

/** Profil de l'utilisateur connecté. */
export interface Profile {
  id: number;
  email: string;
  role: Role;
  lastLoginAt: string | null;
}

@Injectable({ providedIn: 'root' })
export class Accounts {
  private readonly http = inject(HttpClient);

  me(): Observable<Profile> {
    return this.http.get<Profile>('/api/auth/me');
  }

  list(): Observable<Account[]> {
    return this.http.get<Account[]>('/api/auth/users');
  }

  unlock(id: number): Observable<void> {
    return this.http.post<void>(`/api/auth/users/${id}/unlock`, null);
  }
}

export function isLocked(account: Account, now: Date): boolean {
  return account.lockedUntil !== null && new Date(account.lockedUntil).getTime() > now.getTime();
}
