import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';

import {
  CATEGORY_LABELS,
  Incident,
  IncidentChange,
  IncidentPriority,
  Incidents,
  PRIORITIES,
  PRIORITY_LABELS,
  STATUS_LABELS,
  incidentNumber,
  isActive,
} from '../../core/api/incidents';
import { SHORT_MONTHS } from '../../shared/dates';
import { Loadable, loadable, valueOf } from '../../shared/loadable';

const TOAST_MS = 3500;
const UNAVAILABLE = 'Action impossible. Réessayez dans quelques instants.';

export type Filter = 'a-traiter' | 'ouverts' | 'en-cours' | 'clos' | 'tous';
type Decision = 'EN_COURS' | 'RESOLU' | 'REJETE';

const FILTERS: { key: Filter; label: string; keep: (i: Incident) => boolean }[] = [
  { key: 'a-traiter', label: 'À traiter', keep: isActive },
  { key: 'ouverts', label: 'Ouverts', keep: (i) => i.status === 'OUVERT' },
  { key: 'en-cours', label: 'En cours', keep: (i) => i.status === 'EN_COURS' },
  { key: 'clos', label: 'Clos', keep: (i) => !isActive(i) },
  { key: 'tous', label: 'Tous', keep: () => true },
];

const RANK: Record<IncidentPriority, number> = { HAUTE: 0, NORMALE: 1, BASSE: 2 };

const DONE: Record<Decision, string> = {
  EN_COURS: 'pris en charge',
  RESOLU: 'résolu',
  REJETE: 'rejeté',
};

/** Les signalements à traiter d'abord : priorité haute, puis les plus anciens. */
export function triage(list: readonly Incident[]): Incident[] {
  return [...list].sort((a, b) => {
    if (isActive(a) !== isActive(b)) {
      return isActive(a) ? -1 : 1;
    }
    if (!isActive(a)) {
      return b.createdAt.localeCompare(a.createdAt);
    }
    return RANK[a.priority] - RANK[b.priority] || a.createdAt.localeCompare(b.createdAt);
  });
}

interface Draft {
  incident: Incident;
  decision: Decision;
  priority: IncidentPriority;
  comment: string;
}

@Component({
  selector: 'app-admin-incidents',
  imports: [RouterLink],
  templateUrl: './admin-incidents.html',
  styleUrl: './admin-incidents.css',
  host: { '(document:keydown.escape)': 'close()' },
})
export class AdminIncidents {
  private readonly api = inject(Incidents);
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly reloads = signal(0);
  protected readonly state = toSignal(
    toObservable(this.reloads).pipe(switchMap(() => loadable(this.api.all()))),
    { initialValue: { kind: 'loading' } as Loadable<Incident[]> },
  );

  protected readonly filters = FILTERS;
  protected readonly priorities = PRIORITIES;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly categories = CATEGORY_LABELS;
  protected readonly statuses = STATUS_LABELS;
  protected readonly number = incidentNumber;
  protected readonly isActive = isActive;
  protected readonly decisions: [Decision, string][] = [
    ['EN_COURS', 'En cours'],
    ['RESOLU', 'Résolu'],
    ['REJETE', 'Rejeté'],
  ];

  protected readonly filter = signal<Filter>('a-traiter');
  protected readonly q = signal('');
  protected readonly draft = signal<Draft | null>(null);
  protected readonly tried = signal(false);
  protected readonly busy = signal(false);
  protected readonly busyId = signal<number | null>(null);
  protected readonly dialogError = signal<string | null>(null);
  protected readonly toast = signal<string | null>(null);

  private readonly all = computed(() => valueOf(this.state(), []));
  protected readonly counts = computed(() =>
    Object.fromEntries(FILTERS.map((f) => [f.key, this.all().filter(f.keep).length])),
  );
  protected readonly rows = computed(() => {
    const keep = FILTERS.find((f) => f.key === this.filter())!.keep;
    const q = this.q().trim().toLowerCase();
    return triage(
      this.all().filter(
        (i) =>
          keep(i) &&
          (!q ||
            `${i.roomCode} ${i.description} ${i.reporterEmail ?? ''}`.toLowerCase().includes(q)),
      ),
    );
  });
  protected readonly urgent = computed(
    () => this.all().filter((i) => isActive(i) && i.priority === 'HAUTE').length,
  );
  protected readonly commentMissing = computed(() => {
    const draft = this.draft();
    return !!draft && draft.decision === 'REJETE' && !draft.comment.trim();
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.toastTimer));
  }

  protected dayMonth(iso: string): string {
    const date = new Date(iso);
    return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;
  }

  protected retry(): void {
    this.reloads.update((n) => n + 1);
  }

  protected take(incident: Incident): void {
    this.busyId.set(incident.id);
    this.api.update(incident.id, { status: 'EN_COURS' }).subscribe({
      next: () => this.saved(incident, 'EN_COURS'),
      error: (error: unknown) => {
        this.busyId.set(null);
        this.show(this.messageOf(error));
      },
    });
  }

  protected open(incident: Incident): void {
    this.tried.set(false);
    this.dialogError.set(null);
    this.draft.set({
      incident,
      decision: 'RESOLU',
      priority: incident.priority,
      comment: incident.adminComment ?? '',
    });
  }

  protected edit(change: Partial<Omit<Draft, 'incident'>>): void {
    this.dialogError.set(null);
    this.draft.update((draft) => (draft ? { ...draft, ...change } : draft));
  }

  protected close(): void {
    if (!this.busy()) {
      this.draft.set(null);
    }
  }

  protected confirm(): void {
    const draft = this.draft();
    this.tried.set(true);
    if (!draft || this.busy() || this.commentMissing()) {
      return;
    }
    const { incident, decision, priority } = draft;
    const comment = draft.comment.trim();
    const change: IncidentChange = {};
    if (decision !== incident.status) {
      change.status = decision;
    }
    if (priority !== incident.priority) {
      change.priority = priority;
    }
    if (comment && comment !== (incident.adminComment ?? '')) {
      change.comment = comment;
    }
    if (!Object.keys(change).length) {
      this.draft.set(null);
      return;
    }
    this.busy.set(true);
    this.api.update(incident.id, change).subscribe({
      next: () => {
        this.busy.set(false);
        this.draft.set(null);
        this.saved(incident, change.status ? decision : null);
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.dialogError.set(this.messageOf(error));
      },
    });
  }

  private saved(incident: Incident, decision: Decision | null): void {
    this.busyId.set(null);
    this.show(
      decision
        ? `Signalement ${incidentNumber(incident)} ${DONE[decision]}`
        : `Signalement ${incidentNumber(incident)} mis à jour`,
    );
    this.retry();
  }

  private messageOf(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status > 0 && error.status < 500) {
      return (error.error as { detail?: string } | null)?.detail ?? UNAVAILABLE;
    }
    return UNAVAILABLE;
  }

  private show(message: string): void {
    clearTimeout(this.toastTimer);
    this.toast.set(message);
    this.toastTimer = setTimeout(() => this.toast.set(null), TOAST_MS);
  }
}
