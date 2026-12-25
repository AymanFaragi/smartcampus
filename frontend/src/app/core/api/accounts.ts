import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Role } from '../auth/session';

export interface Account {
  id: number;
  email: string;
  role: Role;
  active: boolean;
  failedAttempts: number;
  lockedUntil: string | null;
  lastLoginAt: string | null;
}

export interface AccountInput {
  email: string;
  password: string;
  role: Role;
}

export type SecurityEventType = 'ECHEC_CONNEXION' | 'VERROUILLAGE';

export interface SecurityEvent {
  id: number;
  occurredAt: string;
  type: SecurityEventType;
  email: string;
  ipAddress: string | null;
}

export interface SecurityEventPage {
  items: SecurityEvent[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface SecurityEventSearch {
  email: string;
  type: SecurityEventType | null;
  page: number;
}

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

  create(input: AccountInput): Observable<Account> {
    return this.http.post<Account>('/api/auth/users', input);
  }

  setActive(id: number, active: boolean): Observable<Account> {
    return this.http.patch<Account>(`/api/auth/users/${id}/status`, { active });
  }

  securityEvents({ email, type, page }: SecurityEventSearch): Observable<SecurityEventPage> {
    let params = new HttpParams().set('page', page);
    if (email) {
      params = params.set('email', email);
    }
    if (type) {
      params = params.set('type', type);
    }
    return this.http.get<SecurityEventPage>('/api/auth/security-events', { params });
  }

  unlock(id: number): Observable<void> {
    return this.http.post<void>(`/api/auth/users/${id}/unlock`, null);
  }
}

export function isLocked(account: Account, now: Date): boolean {
  return account.lockedUntil !== null && new Date(account.lockedUntil).getTime() > now.getTime();
}
