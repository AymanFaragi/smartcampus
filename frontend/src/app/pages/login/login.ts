import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { Session } from '../../core/session';
import { Brand } from '../../layout/brand/brand';
import { Planner } from '../../layout/planner/planner';
import { ThemeToggle } from '../../layout/theme-toggle/theme-toggle';

type ServerError =
  | { kind: 'email'; message: string }
  | { kind: 'credentials'; message: string }
  | { kind: 'locked'; message: string }
  | { kind: 'unavailable'; message: string };

const DEFAULT_PAGE = '/tableau-de-bord';

/** N'accepte qu'un chemin interne comme page de retour (pas d'URL externe). */
export function safeReturnUrl(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')
    ? value
    : DEFAULT_PAGE;
}

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, Brand, Planner, ThemeToggle],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly params = inject(ActivatedRoute).snapshot.queryParamMap;

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected readonly sessionExpired = this.params.get('session') === 'expiree';
  protected readonly loading = signal(false);
  protected readonly submitted = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly serverError = signal<ServerError | null>(null);

  constructor() {
    // Une nouvelle saisie efface l'erreur renvoyée par le serveur (et réactive le bouton).
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.serverError.set(null));
  }

  protected submit(): void {
    this.submitted.set(true);
    this.serverError.set(null);
    if (this.form.invalid || this.loading()) {
      return;
    }
    const { email, password } = this.form.getRawValue();
    this.loading.set(true);
    this.form.disable();
    this.session.login(email.trim(), password).subscribe({
      next: () => this.router.navigateByUrl(safeReturnUrl(this.params.get('retour'))),
      error: (error: unknown) => {
        this.loading.set(false);
        this.form.enable();
        this.serverError.set(toServerError(error));
      },
    });
  }

  /** Erreur affichée sous l'e-mail : saisie invalide, ou domaine refusé par le serveur. */
  protected emailError(): string | null {
    const server = this.serverError();
    return this.fieldError('email') ?? (server?.kind === 'email' ? server.message : null);
  }

  protected fieldError(name: 'email' | 'password'): string | null {
    const control = this.form.controls[name];
    if (!(this.submitted() || control.touched) || control.valid) {
      return null;
    }
    if (name === 'password') {
      return 'Le mot de passe est obligatoire';
    }
    return 'Adresse e-mail invalide';
  }
}

function toServerError(error: unknown): ServerError {
  const status = error instanceof HttpErrorResponse ? error.status : 0;
  const detail =
    error instanceof HttpErrorResponse && typeof error.error?.detail === 'string'
      ? error.error.detail
      : null;
  switch (status) {
    case 400:
      return {
        kind: 'email',
        message: detail ?? "Format d'e-mail invalide (domaine institutionnel requis)",
      };
    case 401:
      return { kind: 'credentials', message: detail ?? 'E-mail ou mot de passe incorrect' };
    case 423:
      return {
        kind: 'locked',
        message: detail ?? 'Compte temporairement verrouillé, réessayez plus tard',
      };
    default:
      return {
        kind: 'unavailable',
        message: 'Un service est momentanément indisponible. Réessayez dans quelques instants.',
      };
  }
}
