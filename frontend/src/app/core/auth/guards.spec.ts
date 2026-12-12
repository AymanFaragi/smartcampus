import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';

import { fakeToken } from '../../testing';
import { authGuard, guestGuard, roleGuard } from './guards';

describe('guards', () => {
  const route = {} as ActivatedRouteSnapshot;
  const state = { url: '/reserver' } as RouterStateSnapshot;

  function signIn(token: string | null): void {
    localStorage.clear();
    if (token) {
      localStorage.setItem('smartcampus.token', token);
    }
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient()] });
  }

  function run(guard: typeof authGuard): string | boolean {
    const result = TestBed.runInInjectionContext(() => guard(route, state));
    return result instanceof UrlTree
      ? TestBed.inject(Router).serializeUrl(result)
      : (result as boolean);
  }

  it('authGuard : laisse passer un utilisateur connecté', () => {
    signIn(fakeToken());
    expect(run(authGuard)).toBe(true);
  });

  it('authGuard : renvoie vers la connexion en gardant la page demandée', () => {
    signIn(null);
    expect(run(authGuard)).toBe('/connexion?retour=%2Freserver');
  });

  it('authGuard : un jeton expiré renvoie vers la connexion', () => {
    signIn(fakeToken('ETUDIANT', -5));
    expect(run(authGuard)).toBe('/connexion?retour=%2Freserver');
  });

  it('guestGuard : un utilisateur connecté va au tableau de bord', () => {
    signIn(fakeToken());
    expect(run(guestGuard)).toBe('/tableau-de-bord');
  });

  it('guestGuard : laisse passer un visiteur', () => {
    signIn(null);
    expect(run(guestGuard)).toBe(true);
  });

  it('roleGuard : un administrateur accède à l’administration', () => {
    signIn(fakeToken('ADMIN'));
    expect(run(roleGuard('ADMIN'))).toBe(true);
  });

  it('roleGuard : un étudiant voit la page « Accès refusé »', () => {
    signIn(fakeToken('ETUDIANT'));
    expect(run(roleGuard('ADMIN'))).toBe('/acces-refuse');
  });
});
