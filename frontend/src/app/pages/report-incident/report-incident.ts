import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { map, switchMap } from 'rxjs';

import {
  CATEGORIES,
  CATEGORY_LABELS,
  Incident,
  IncidentCategory,
  Incidents,
  MAX_DESCRIPTION,
  MIN_DESCRIPTION,
  incidentNumber,
} from '../../core/api/incidents';
import { NO_SEARCH, Room, Rooms } from '../../core/api/rooms';
import { Loadable, loadable, valueOf } from '../../shared/loadable';

const ROOMS_PAGE = 100;
const UNAVAILABLE = 'Envoi impossible. Réessayez dans quelques instants.';

type Field = 'roomId' | 'category' | 'description';

export function roomIdFrom(value: string | undefined): number | null {
  const id = Number(value);
  return value && Number.isSafeInteger(id) && id > 0 ? id : null;
}

@Component({
  selector: 'app-report-incident',
  imports: [RouterLink],
  templateUrl: './report-incident.html',
  styleUrl: './report-incident.css',
})
export class ReportIncident {
  private readonly incidentsApi = inject(Incidents);
  private readonly roomsApi = inject(Rooms);

  /** Salle choisie depuis la page d'une salle (?salle=12). */
  readonly salle = input<string>();

  private readonly reloads = signal(0);
  protected readonly rooms = toSignal(
    toObservable(this.reloads).pipe(
      switchMap(() =>
        loadable(this.roomsApi.list(NO_SEARCH, 0, ROOMS_PAGE).pipe(map((page) => page.items))),
      ),
    ),
    { initialValue: { kind: 'loading' } as Loadable<Room[]> },
  );

  protected readonly categories = CATEGORIES;
  protected readonly labels = CATEGORY_LABELS;
  protected readonly max = MAX_DESCRIPTION;
  protected readonly number = incidentNumber;

  protected readonly roomId = linkedSignal(() => roomIdFrom(this.salle()));
  protected readonly category = signal<IncidentCategory | null>(null);
  protected readonly description = signal('');

  protected readonly submitted = signal(false);
  protected readonly sending = signal(false);
  protected readonly serverErrors = signal<Partial<Record<Field, string>>>({});
  protected readonly error = signal<string | null>(null);
  protected readonly created = signal<Incident | null>(null);

  protected readonly roomList = computed(() => valueOf(this.rooms(), []));
  protected readonly room = computed(
    () => this.roomList().find((r) => r.id === this.roomId()) ?? null,
  );

  protected readonly length = computed(() => this.description().trim().length);

  private readonly localErrors = computed(() => {
    const errors: Partial<Record<Field, string>> = {};
    if (this.roomId() === null) {
      errors.roomId = 'Choisissez une salle';
    }
    if (this.category() === null) {
      errors.category = 'Choisissez une catégorie';
    }
    if (this.length() < MIN_DESCRIPTION) {
      errors.description = `Décrivez le problème en ${MIN_DESCRIPTION} caractères au moins`;
    }
    return errors;
  });

  protected readonly errors = computed(() => ({
    ...(this.submitted() ? this.localErrors() : {}),
    ...this.serverErrors(),
  }));

  protected pickRoom(value: string): void {
    this.roomId.set(roomIdFrom(value));
    this.clearServer('roomId');
  }

  protected pickCategory(category: IncidentCategory): void {
    this.category.set(category);
    this.clearServer('category');
  }

  protected write(value: string): void {
    this.description.set(value);
    this.clearServer('description');
  }

  protected retryRooms(): void {
    this.reloads.update((n) => n + 1);
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.submitted.set(true);
    this.error.set(null);
    const roomId = this.roomId();
    const category = this.category();
    if (Object.keys(this.localErrors()).length || roomId === null || category === null) {
      return;
    }
    this.sending.set(true);
    this.incidentsApi
      .report({ roomId, category, description: this.description().trim() })
      .subscribe({
        next: (incident) => {
          this.sending.set(false);
          this.created.set(incident);
        },
        error: (error: unknown) => {
          this.sending.set(false);
          this.showError(error);
        },
      });
  }

  protected again(): void {
    this.created.set(null);
    this.category.set(null);
    this.description.set('');
    this.submitted.set(false);
  }

  private showError(error: unknown): void {
    if (!(error instanceof HttpErrorResponse) || error.status === 0 || error.status >= 500) {
      this.error.set(UNAVAILABLE);
      return;
    }
    const body = error.error as { detail?: string; errors?: Partial<Record<Field, string>> } | null;
    if (body?.errors && Object.keys(body.errors).length) {
      this.serverErrors.set(body.errors);
    } else {
      this.error.set(body?.detail ?? UNAVAILABLE);
    }
  }

  private clearServer(field: Field): void {
    this.error.set(null);
    this.serverErrors.update(({ [field]: _, ...rest }) => rest);
  }
}
