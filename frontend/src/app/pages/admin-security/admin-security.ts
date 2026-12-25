import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';

import {
  Account,
  Accounts,
  SecurityEvent,
  SecurityEventPage,
  SecurityEventSearch,
  SecurityEventType,
  isLocked,
} from '../../core/api/accounts';
import { timestamp } from '../../shared/dates';
import { Loadable, loadable, valueOf } from '../../shared/loadable';

const TOAST_MS = 3500;
const SEARCH_MS = 250;

const TYPES: { key: SecurityEventType | null; label: string }[] = [
  { key: null, label: 'Tous' },
  { key: 'ECHEC_CONNEXION', label: 'Échecs' },
  { key: 'VERROUILLAGE', label: 'Verrouillages' },
];

@Component({
  selector: 'app-admin-security',
  imports: [RouterLink],
  templateUrl: './admin-security.html',
  styleUrl: './admin-security.css',
  host: { '(document:keydown.escape)': 'dismiss()' },
})
export class AdminSecurity {
  private readonly api = inject(Accounts);
  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly search = signal<SecurityEventSearch>({ email: '', type: null, page: 0 });
  protected readonly state = toSignal(
    toObservable(this.search).pipe(switchMap((s) => loadable(this.api.securityEvents(s)))),
    { initialValue: { kind: 'loading' } as Loadable<SecurityEventPage> },
  );

  private readonly accountReloads = signal(0);
  private readonly accounts = toSignal(
    toObservable(this.accountReloads).pipe(switchMap(() => loadable(this.api.list()))),
    { initialValue: { kind: 'loading' } as Loadable<Account[]> },
  );

  protected readonly types = TYPES;
  protected readonly asking = signal<Account | null>(null);
  protected readonly busy = signal(false);
  protected readonly dialogError = signal<string | null>(null);
  protected readonly toast = signal<string | null>(null);

  protected readonly result = computed(() => {
    const state = this.state();
    return state.kind === 'ready' ? state.value : null;
  });

  /** Le dernier verrouillage affiché d'un compte propose de le déverrouiller s'il l'est encore. */
  protected readonly rows = computed(() => {
    const now = new Date();
    const locked = new Map(
      valueOf(this.accounts(), [])
        .filter((a) => isLocked(a, now))
        .map((a) => [a.email, a]),
    );
    return (this.result()?.items ?? []).map((event: SecurityEvent) => {
      const account = event.type === 'VERROUILLAGE' ? locked.get(event.email) : undefined;
      if (account) {
        locked.delete(event.email);
      }
      return { event, at: timestamp(new Date(event.occurredAt)), locked: account ?? null };
    });
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.toastTimer);
      clearTimeout(this.searchTimer);
    });
  }

  protected searchEmail(value: string): void {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(
      () => this.search.update((s) => ({ ...s, email: value.trim(), page: 0 })),
      SEARCH_MS,
    );
  }

  protected setType(type: SecurityEventType | null): void {
    this.search.update((s) => ({ ...s, type, page: 0 }));
  }

  protected turn(delta: number): void {
    this.search.update((s) => ({ ...s, page: s.page + delta }));
  }

  protected reload(): void {
    this.search.update((s) => ({ ...s }));
  }

  protected ask(account: Account): void {
    this.dialogError.set(null);
    this.asking.set(account);
  }

  protected dismiss(): void {
    if (!this.busy()) {
      this.asking.set(null);
    }
  }

  protected unlock(): void {
    const account = this.asking();
    if (!account || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.api.unlock(account.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.asking.set(null);
        this.show(`Compte déverrouillé · ${account.email}`);
        this.accountReloads.update((n) => n + 1);
      },
      error: () => {
        this.busy.set(false);
        this.dialogError.set('Déverrouillage impossible. Réessayez dans quelques instants.');
      },
    });
  }

  private show(message: string): void {
    clearTimeout(this.toastTimer);
    this.toast.set(message);
    this.toastTimer = setTimeout(() => this.toast.set(null), TOAST_MS);
  }
}
