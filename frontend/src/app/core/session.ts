import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, map } from 'rxjs';

export type Role = 'ETUDIANT' | 'ENSEIGNANT' | 'ADMIN';

/** Libellés courts des rôles (barre de navigation, profil). */
export const ROLE_LABELS: Record<Role, string> = {
  ETUDIANT: 'ÉTUDIANT',
  ENSEIGNANT: 'ENSEIGNANT',
  ADMIN: 'ADMIN',
};

export interface User {
  id: number;
  email: string;
  role: Role;
}

interface LoginResponse {
  token: string;
  expiresIn: number;
  user: User;
}

interface Claims {
  sub: string;
  email: string;
  role: Role;
  exp: number;
}

const STORAGE_KEY = 'smartcampus.token';

/** Lit le contenu d'un JWT sans le vérifier : la signature est contrôlée par la gateway. */
export function readClaims(token: string): Claims | null {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(payload)
        .split('')
        .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join(''),
    );
    const claims = JSON.parse(json) as Claims;
    return claims.exp && claims.email && claims.role ? claims : null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly http = inject(HttpClient);
  private readonly token = signal<string | null>(this.restore());

  private readonly claims = computed(() => {
    const token = this.token();
    return token ? readClaims(token) : null;
  });

  readonly user = computed<User | null>(() => {
    const claims = this.claims();
    return claims ? { id: Number(claims.sub), email: claims.email, role: claims.role } : null;
  });

  /** Fin de validité du jeton, en millisecondes (null hors session). */
  readonly expiresAt = computed(() => {
    const claims = this.claims();
    return claims ? claims.exp * 1000 : null;
  });

  currentToken(): string | null {
    return this.isAuthenticated() ? this.token() : null;
  }

  isAuthenticated(): boolean {
    const claims = this.claims();
    return claims !== null && claims.exp * 1000 > Date.now();
  }

  hasRole(role: Role): boolean {
    return this.isAuthenticated() && this.user()?.role === role;
  }

  login(email: string, password: string): Observable<User> {
    return this.http.post<LoginResponse>('/api/auth/login', { email, password }).pipe(
      map((response) => {
        this.store(response.token);
        return response.user;
      }),
    );
  }

  /** Révoque le jeton côté serveur ; la session locale est vidée même si l'appel échoue. */
  logout(): Observable<void> {
    return this.http.post<void>('/api/auth/logout', null).pipe(finalize(() => this.clear()));
  }

  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
    this.token.set(null);
  }

  private store(token: string): void {
    localStorage.setItem(STORAGE_KEY, token);
    this.token.set(token);
  }

  private restore(): string | null {
    const token = localStorage.getItem(STORAGE_KEY);
    const claims = token ? readClaims(token) : null;
    if (!claims || claims.exp * 1000 <= Date.now()) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return token;
  }
}
