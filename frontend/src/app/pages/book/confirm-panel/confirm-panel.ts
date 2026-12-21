import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Booking, STUDENT_QUOTA } from '../../../core/api/bookings';
import { Room } from '../../../core/api/rooms';

export type Result = 'ok' | 'taken' | 'limit' | 'gone';

export interface Confirmation {
  attendees: number;
  purpose: string;
}

const PURPOSE_MAX = 200;

@Component({
  selector: 'app-confirm-panel',
  imports: [RouterLink],
  templateUrl: './confirm-panel.html',
  styleUrl: './confirm-panel.css',
})
export class ConfirmPanel {
  readonly room = input<Room | null>(null);
  readonly dayLabel = input.required<string>();
  readonly timeLabel = input.required<string>();
  readonly people = input.required<number>();
  readonly result = input<Result | null>(null);
  readonly booked = input<Booking | null>(null);
  readonly error = input<string | null>(null);
  readonly sending = input(false);
  readonly missing = input<string | null>(null);

  readonly confirm = output<Confirmation>();
  readonly cancel = output<void>();
  readonly others = output<void>();
  readonly restart = output<void>();

  protected readonly purposeMax = PURPOSE_MAX;
  protected readonly pips = Array.from({ length: STUDENT_QUOTA });

  protected readonly attendees = linkedSignal(() =>
    Math.min(this.people(), this.room()?.capacity ?? this.people()),
  );
  protected readonly purpose = linkedSignal<number | undefined, string>({
    source: () => this.room()?.id,
    computation: () => '',
  });
  protected readonly bump = signal(0);
  protected readonly tried = linkedSignal({
    source: () => this.room()?.id,
    computation: () => false,
  });

  protected readonly atMax = computed(() => this.attendees() >= (this.room()?.capacity ?? 0));
  protected readonly noPurpose = computed(() => !this.purpose().trim());
  protected readonly where = computed(() => {
    const room = this.room();
    if (!room) {
      return '';
    }
    const floor = room.floor ? `ét. ${room.floor}` : 'RDC';
    return room.building === 'AMPHI' ? `Amphis, ${floor}` : `Bât. ${room.building}, ${floor}`;
  });

  protected less(): void {
    this.attendees.update((n) => Math.max(1, n - 1));
    this.bump.set(0);
  }

  protected more(): void {
    if (this.atMax()) {
      this.bump.update((n) => n + 1);
    } else {
      this.attendees.update((n) => n + 1);
    }
  }

  protected write(event: Event): void {
    this.purpose.set((event.target as HTMLTextAreaElement).value.slice(0, PURPOSE_MAX));
  }

  protected send(): void {
    this.tried.set(true);
    if (this.noPurpose() || this.sending()) {
      return;
    }
    this.confirm.emit({ attendees: this.attendees(), purpose: this.purpose().trim() });
  }
}
