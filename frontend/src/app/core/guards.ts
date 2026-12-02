import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { Role, Session } from './session';

/** Pages réservées aux utilisateurs connectés. */
export const authGuard: CanActivateFn = (_route, state) => {
  const session = inject(Session);
  if (session.isAuthenticated()) {
    return true;
  }
  session.clear();
  return inject(Router).createUrlTree(['/connexion'], { queryParams: { retour: state.url } });
};

/** Accueil et connexion : un utilisateur déjà connecté va au tableau de bord. */
export const guestGuard: CanActivateFn = () =>
  inject(Session).isAuthenticated() ? inject(Router).createUrlTree(['/tableau-de-bord']) : true;

/** Pages réservées à un rôle ; les autres utilisateurs voient la page « Accès refusé ». */
export function roleGuard(role: Role): CanActivateFn {
  return () => {
    const session = inject(Session);
    if (!session.isAuthenticated()) {
      return inject(Router).createUrlTree(['/connexion']);
    }
    return session.hasRole(role) ? true : inject(Router).createUrlTree(['/acces-refuse']);
  };
}
