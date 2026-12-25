import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, output, signal } from '@angular/core';

import { Account, Accounts } from '../../../core/api/accounts';
import { ROLE_LABELS, Role } from '../../../core/auth/session';

type Field = 'email' | 'password' | 'role';

const EMAIL = /^[^\s@]+@usms\.ac\.ma$/i;
const LETTERS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const GENERATED_LENGTH = 14;
const FAILURE = 'Création impossible. Réessayez dans quelques instants.';

export function isStrong(password: string): boolean {
  return (
    password.length >= 8 &&
    new TextEncoder().encode(password).length <= 72 &&
    /\p{L}/u.test(password) &&
    /\p{Nd}/u.test(password)
  );
}

/** Mot de passe aléatoire, sans caractères ambigus (0/O, 1/l/I). */
export function generatePassword(): string {
  for (;;) {
    const values = crypto.getRandomValues(new Uint32Array(GENERATED_LENGTH));
    const alphabet = LETTERS + DIGITS;
    const password = Array.from(values, (n) => alphabet[n % alphabet.length]).join('');
    if (isStrong(password)) {
      return password;
    }
  }
}

@Component({
  selector: 'app-account-form',
  templateUrl: './account-form.html',
  styleUrl: './account-form.css',
  host: { '(document:keydown.escape)': 'close()' },
})
export class AccountForm {
  private readonly api = inject(Accounts);

  readonly saved = output<Account>();
  readonly closed = output<void>();

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly role = signal<Role>('ETUDIANT');
  protected readonly visible = signal(false);

  protected readonly tried = signal(false);
  protected readonly saving = signal(false);
  protected readonly serverErrors = signal<Partial<Record<Field, string>>>({});
  protected readonly failure = signal<string | null>(null);

  protected readonly roles = Object.entries(ROLE_LABELS) as [Role, string][];

  private readonly localErrors = computed(() => {
    const errors: Partial<Record<Field, string>> = {};
    if (!EMAIL.test(this.email().trim())) {
      errors.email = "L'adresse doit se terminer par @usms.ac.ma";
    }
    if (!isStrong(this.password())) {
      errors.password = '8 à 72 caractères, avec au moins une lettre et un chiffre';
    }
    return errors;
  });

  protected error(field: Field): string | null {
    return (
      this.serverErrors()[field] ?? (this.tried() ? (this.localErrors()[field] ?? null) : null)
    );
  }

  protected setEmail(value: string): void {
    this.email.set(value);
    this.serverErrors.set({});
  }

  protected setPassword(value: string): void {
    this.password.set(value);
    this.serverErrors.set({});
  }

  protected generate(): void {
    this.setPassword(generatePassword());
    this.visible.set(true);
  }

  protected close(): void {
    if (!this.saving()) {
      this.closed.emit();
    }
  }

  protected save(): void {
    this.tried.set(true);
    this.failure.set(null);
    if (Object.keys(this.localErrors()).length > 0 || this.saving()) {
      return;
    }
    this.saving.set(true);
    this.api
      .create({ email: this.email().trim(), password: this.password(), role: this.role() })
      .subscribe({
        next: (account) => {
          this.saving.set(false);
          this.saved.emit(account);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.showError(error);
        },
      });
  }

  private showError(error: unknown): void {
    if (!(error instanceof HttpErrorResponse) || error.status === 0 || error.status >= 500) {
      this.failure.set(FAILURE);
      return;
    }
    const body = error.error as { detail?: string; errors?: Partial<Record<Field, string>> } | null;
    if (error.status === 409) {
      this.serverErrors.set({ email: body?.detail ?? 'Ce compte existe déjà' });
    } else if (body?.errors) {
      this.serverErrors.set(body.errors);
    } else {
      this.failure.set(body?.detail ?? FAILURE);
    }
  }
}
