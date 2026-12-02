import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ServiceStatus } from '../../core/service-status';
import { Role, Session } from '../../core/session';
import { Brand } from '../brand/brand';
import { ThemeToggle } from '../theme-toggle/theme-toggle';

const ROLE_LABELS: Record<Role, string> = {
  ETUDIANT: 'Étudiant',
  ENSEIGNANT: 'Enseignant',
  ADMIN: 'Admin',
};

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Brand, ThemeToggle],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  private readonly session = inject(Session);
  protected readonly router = inject(Router);
  protected readonly status = inject(ServiceStatus);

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

  protected readonly menuOpen = signal(false);
  protected readonly adminOpen = signal(false);
  protected readonly sheetOpen = signal(false);
  protected readonly year = new Date().getFullYear();

  protected toggleUserMenu(): void {
    this.menuOpen.update((open) => !open);
    this.adminOpen.set(false);
  }

  protected toggleAdminMenu(): void {
    this.adminOpen.update((open) => !open);
    this.menuOpen.set(false);
  }

  protected closeMenus(): void {
    this.menuOpen.set(false);
    this.adminOpen.set(false);
    this.sheetOpen.set(false);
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
