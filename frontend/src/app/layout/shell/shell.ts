import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ServiceStatus } from '../../core/service-status';
import { ROLE_LABELS, Session } from '../../core/auth/session';
import { Brand } from '../brand/brand';
import { ThemeToggle } from '../theme-toggle/theme-toggle';

export const MAIN_LINKS = [
  { path: '/salles', label: 'Salles' },
  { path: '/reserver', label: 'Réserver' },
  { path: '/mes-reservations', label: 'Mes réservations' },
  { path: '/signalements', label: 'Signalements' },
];

export const ADMIN_LINKS = [
  {
    path: '/admin/salles',
    label: 'Salles',
    description: 'Créer, modifier et désactiver des salles',
  },
  {
    path: '/admin/reservations',
    label: 'Réservations',
    description: 'Consulter et annuler les réservations',
  },
  {
    path: '/admin/signalements',
    label: 'Signalements',
    description: 'Traiter les problèmes signalés',
  },
  { path: '/admin/comptes', label: 'Comptes', description: 'Créer, désactiver, déverrouiller' },
  {
    path: '/admin/securite',
    label: 'Journal de sécurité',
    description: 'Comptes verrouillés après trois échecs',
  },
];

type Menu = 'admin' | 'user' | 'sheet' | null;

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Brand, ThemeToggle],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
  host: {
    '(document:click)': 'closeOnOutsideClick($event)',
    '(document:keydown.escape)': 'closeMenus()',
  },
})
export class Shell {
  private readonly session = inject(Session);
  private readonly host = inject(ElementRef<HTMLElement>);
  protected readonly router = inject(Router);
  protected readonly status = inject(ServiceStatus);

  protected readonly mainLinks = MAIN_LINKS;
  protected readonly adminLinks = ADMIN_LINKS;
  protected readonly year = new Date().getFullYear();

  protected readonly user = this.session.user;
  protected readonly isAdmin = computed(() => this.user()?.role === 'ADMIN');
  protected readonly roleLabel = computed(() => {
    const user = this.user();
    return user ? ROLE_LABELS[user.role] : '';
  });
  protected readonly initials = computed(() => {
    const local = this.user()?.email.split('@')[0] ?? '';
    return local
      .split(/[._-]/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');
  });

  protected readonly menu = signal<Menu>(null);

  protected toggle(menu: Exclude<Menu, null>): void {
    this.menu.update((current) => (current === menu ? null : menu));
  }

  protected closeMenus(): void {
    this.menu.set(null);
  }

  protected closeOnOutsideClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    const inside = target && this.host.nativeElement.querySelector('.nav')?.contains(target);
    if (!inside && this.menu() !== 'sheet') {
      this.closeMenus();
    }
  }

  protected retry(): void {
    this.status.unavailable.set(false);
    this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
  }

  protected logout(): void {
    this.closeMenus();
    this.session.logout().subscribe({
      complete: () => this.router.navigate(['/connexion']),
      error: () => this.router.navigate(['/connexion']),
    });
  }
}
