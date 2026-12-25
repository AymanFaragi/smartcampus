import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable, switchMap } from 'rxjs';

import { Account, Accounts, isLocked } from '../../core/api/accounts';
import { ROLE_LABELS, Role, Session } from '../../core/auth/session';
import { clockTime, timestamp } from '../../shared/dates';
import { Loadable, loadable, valueOf } from '../../shared/loadable';
import { AccountForm } from './account-form/account-form';

const TOAST_MS = 3500;
const UNAVAILABLE = 'Action impossible. Réessayez dans quelques instants.';

type Status = 'actif' | 'verrouille' | 'desactive';
type Filter = Status | 'tous';

interface Row {
  account: Account;
  status: Status;
  until: string;
  lastLogin: string;
  own: boolean;
}

interface Question {
  kind: 'desactiver' | 'deverrouiller';
  account: Account;
}

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'tous', label: 'Tous' },
  { key: 'actif', label: 'Actifs' },
  { key: 'verrouille', label: 'Verrouillés' },
  { key: 'desactive', label: 'Désactivés' },
];

const ROLES: { key: Role | null; label: string }[] = [
  { key: null, label: 'Tous les rôles' },
  { key: 'ETUDIANT', label: 'Étudiants' },
  { key: 'ENSEIGNANT', label: 'Enseignants' },
  { key: 'ADMIN', label: 'Admins' },
];

function statusOf(account: Account, now: Date): Status {
  if (!account.active) {
    return 'desactive';
  }
  return isLocked(account, now) ? 'verrouille' : 'actif';
}

@Component({
  selector: 'app-admin-accounts',
  imports: [RouterLink, AccountForm],
  templateUrl: './admin-accounts.html',
  styleUrl: './admin-accounts.css',
  host: { '(document:keydown.escape)': 'dismiss()' },
})
export class AdminAccounts {
  private readonly api = inject(Accounts);
  private readonly me = inject(Session).user;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly reloads = signal(0);
  protected readonly state = toSignal(
    toObservable(this.reloads).pipe(switchMap(() => loadable(this.api.list()))),
    { initialValue: { kind: 'loading' } as Loadable<Account[]> },
  );

  protected readonly filters = FILTERS;
  protected readonly roles = ROLES;
  protected readonly roleLabels = ROLE_LABELS;
  protected readonly filter = signal<Filter>('tous');
  protected readonly role = signal<Role | null>(null);
  protected readonly q = signal('');

  protected readonly creating = signal(false);
  protected readonly asking = signal<Question | null>(null);
  protected readonly busy = signal(false);
  protected readonly dialogError = signal<string | null>(null);
  protected readonly toast = signal<string | null>(null);

  private readonly rows = computed(() => {
    const now = new Date();
    return valueOf(this.state(), []).map((account): Row => {
      const status = statusOf(account, now);
      return {
        account,
        status,
        until: status === 'verrouille' ? clockTime(new Date(account.lockedUntil!)) : '',
        lastLogin: account.lastLoginAt ? timestamp(new Date(account.lastLoginAt)) : 'JAMAIS',
        own: account.id === this.me()?.id,
      };
    });
  });
  protected readonly counts = computed(() =>
    Object.fromEntries(
      FILTERS.map((f) => [
        f.key,
        this.rows().filter((r) => f.key === 'tous' || r.status === f.key).length,
      ]),
    ),
  );
  protected readonly visible = computed(() => {
    const q = this.q().trim().toLowerCase();
    return this.rows().filter(
      (r) =>
        (this.filter() === 'tous' || r.status === this.filter()) &&
        (!this.role() || r.account.role === this.role()) &&
        r.account.email.includes(q),
    );
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.toastTimer));
  }

  protected reload(): void {
    this.reloads.update((n) => n + 1);
  }

  protected created(account: Account): void {
    this.creating.set(false);
    this.show(`Compte créé · ${account.email}`);
    this.reload();
  }

  protected ask(kind: Question['kind'], account: Account): void {
    this.dialogError.set(null);
    this.asking.set({ kind, account });
  }

  protected dismiss(): void {
    if (!this.busy()) {
      this.asking.set(null);
    }
  }

  protected confirm(): void {
    const question = this.asking();
    if (!question) {
      return;
    }
    const { id, email } = question.account;
    if (question.kind === 'desactiver') {
      this.run(this.api.setActive(id, false), `Compte désactivé · ${email}`);
    } else {
      this.run(this.api.unlock(id), `Compte déverrouillé · ${email}`);
    }
  }

  protected reactivate(account: Account): void {
    this.run(this.api.setActive(account.id, true), `Compte réactivé · ${account.email}`);
  }

  private run(action: Observable<unknown>, done: string): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    action.subscribe({
      next: () => {
        this.busy.set(false);
        this.asking.set(null);
        this.show(done);
        this.reload();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        const message = messageOf(error);
        if (this.asking()) {
          this.dialogError.set(message);
        } else {
          this.show(message);
        }
      },
    });
  }

  private show(message: string): void {
    clearTimeout(this.toastTimer);
    this.toast.set(message);
    this.toastTimer = setTimeout(() => this.toast.set(null), TOAST_MS);
  }
}

function messageOf(error: unknown): string {
  if (error instanceof HttpErrorResponse && error.status > 0 && error.status < 500) {
    return (error.error as { detail?: string } | null)?.detail ?? UNAVAILABLE;
  }
  return UNAVAILABLE;
}
