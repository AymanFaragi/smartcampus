import { Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Room } from '../../../core/api/rooms';
import { defaultDay, firstSlot } from '../../../shared/dates';

const SLOTS = 24;
const MAX_SLOTS = 8;
/** Créneau proposé : 10 h à 12 h, ou le premier encore possible aujourd'hui. */
const DEFAULT_START = 4;
const DEFAULT_LENGTH = 4;
const WEEKDAYS = ['DIM', 'LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM'];
const LONG_DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];
const SHORT_MONTHS = [
  'JANV.',
  'FÉVR.',
  'MARS',
  'AVR.',
  'MAI',
  'JUIN',
  'JUIL.',
  'AOÛT',
  'SEPT.',
  'OCT.',
  'NOV.',
  'DÉC.',
];

export function slotTime(slot: number): string {
  const minutes = 480 + slot * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 ? '30' : '00'}`;
}

export function nextDays(from: Date, count = 6): Date[] {
  const days: Date[] = [];
  const day = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  while (days.length < count) {
    if (day.getDay() !== 0) {
      days.push(new Date(day));
    }
    day.setDate(day.getDate() + 1);
  }
  return days;
}

function isoDate(day: Date): string {
  const month = String(day.getMonth() + 1).padStart(2, '0');
  return `${day.getFullYear()}-${month}-${String(day.getDate()).padStart(2, '0')}`;
}

@Component({
  selector: 'app-room-booking',
  imports: [RouterLink],
  templateUrl: './room-booking.html',
  styleUrl: './room-booking.css',
})
export class RoomBooking {
  readonly room = input.required<Room>();

  private readonly now = new Date();
  protected readonly days = nextDays(defaultDay(this.now)).map((date) => ({
    date,
    wd: WEEKDAYS[date.getDay()],
    n: date.getDate(),
    aria: `${LONG_DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`,
  }));
  protected readonly day = signal(0);
  private readonly minSlot = computed(() =>
    isoDate(this.days[this.day()].date) === isoDate(this.now) ? firstSlot(this.now) : 0,
  );
  protected readonly start = signal(Math.max(DEFAULT_START, this.minSlot()));
  protected readonly end = signal(Math.min(this.start() + DEFAULT_LENGTH, SLOTS));
  protected readonly mode = signal<'start' | 'end'>('start');
  protected readonly error = signal('');

  protected readonly dayLabel = computed(() => {
    const date = this.days[this.day()].date;
    return `${LONG_DAYS[date.getDay()].toUpperCase()} ${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;
  });
  protected readonly duration = computed(() => {
    const minutes = (this.end() - this.start()) * 30;
    return minutes > 0 ? `${Math.floor(minutes / 60)} h${minutes % 60 ? ' 30' : ''}` : '—';
  });
  protected readonly rows = computed(() =>
    [0, 12].map((base) => ({
      hours: [0, 2, 4, 6, 8, 10].map((offset) => slotTime(base + offset).slice(0, 2) + 'H'),
      cells: Array.from({ length: 12 }, (_, k) => {
        const slot = base + k;
        const inside = slot >= this.start() && slot < this.end();
        return {
          slot,
          inside,
          first: slot === this.start(),
          last: slot === this.end() - 1,
          past: slot < this.minSlot(),
          aria: slotTime(slot) + (inside ? ', dans le créneau' : ''),
        };
      }),
    })),
  );
  protected readonly startTime = computed(() => slotTime(this.start()));
  protected readonly endTime = computed(() => slotTime(this.end()));
  protected readonly query = computed(() => ({
    salle: this.room().id,
    date: isoDate(this.days[this.day()].date),
    debut: this.startTime(),
    fin: this.endTime(),
  }));

  protected pickDay(index: number): void {
    this.day.set(index);
    if (this.start() < this.minSlot()) {
      this.start.set(this.minSlot());
      this.end.set(Math.min(this.start() + DEFAULT_LENGTH, SLOTS));
      this.mode.set('start');
      this.error.set('');
    }
  }

  protected pick(slot: number): void {
    if (this.mode() === 'start' || slot < this.start()) {
      this.start.set(slot);
      this.end.set(Math.min(slot + 2, SLOTS));
      this.mode.set('end');
      this.error.set('');
      return;
    }
    const end = slot + 1;
    if (end - this.start() > MAX_SLOTS) {
      this.end.set(this.start() + MAX_SLOTS);
      this.error.set('Durée limitée à 4 heures');
    } else {
      this.end.set(end);
      this.error.set('');
    }
    this.mode.set('start');
  }
}
