import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';

import { Accounts, Profile as ProfileData } from '../../core/accounts';
import { ROLE_LABELS, Session } from '../../core/session';
import { Theme, ThemePreference } from '../../core/theme';
import { Loadable, loadable } from '../dashboard/loadable';
import { longDate } from '../dashboard/dates';

/** « mercredi 3 décembre · 09:40 » */
export function dateTime(date: Date): string {
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  return `${longDate(date)} · ${time}`;
}

/** Mon profil : identité, session en cours, préférence de thème et déconnexion. */
@Component({
  selector: 'app-profile',
  templateUrl: './profile.html',
  styleUrl: './profile.css',
})
export class Profile {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly theme = inject(Theme);

  protected readonly profile = toSignal(loadable(inject(Accounts).me()), {
    initialValue: { kind: 'loading' } as Loadable<ProfileData>,
  });

  protected readonly user = this.session.user;
  protected readonly role = computed(() => {
    const user = this.user();
    return user ? ROLE_LABELS[user.role] : '';
  });
  protected readonly initials = computed(() =>
    (this.user()?.email.split('@')[0] ?? '')
      .split(/[._-]/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join(''),
  );

  protected readonly lastLogin = computed(() => {
    const state = this.profile();
    if (state.kind === 'loading') {
      return '…';
    }
    if (state.kind === 'error' || !state.value.lastLoginAt) {
      return '—';
    }
    return dateTime(new Date(state.value.lastLoginAt));
  });

  protected readonly expires = computed(() => {
    const at = this.session.expiresAt();
    return at ? dateTime(new Date(at)) : '—';
  });

  protected readonly themes: [ThemePreference, string][] = [
    ['clair', 'Clair'],
    ['sombre', 'Sombre'],
    ['systeme', 'Système'],
  ];

  protected logout(): void {
    this.session.logout().subscribe({
      complete: () => this.router.navigate(['/connexion']),
      error: () => this.router.navigate(['/connexion']),
    });
  }
}
