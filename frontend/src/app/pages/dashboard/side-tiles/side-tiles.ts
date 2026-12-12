import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Booking, STUDENT_QUOTA, startOf } from '../../../core/api/bookings';
import { CATEGORY_LABELS, Incident } from '../../../core/api/incidents';
import {
  SHORT_MONTHS,
  WEEKDAYS,
  bookingMinutes,
  durationLabel,
  parseDate,
  relativeDay,
  startOfDay,
  timeRange,
} from '../../../shared/dates';
import { Loadable } from '../../../shared/loadable';

const RING = 2 * Math.PI * 42;
const GAP = 14;

@Component({
  selector: 'app-side-tiles',
  imports: [RouterLink],
  templateUrl: './side-tiles.html',
  styleUrl: './side-tiles.css',
  host: { class: 'flex flex-col gap-4' },
})
export class SideTiles {
  readonly upcoming = input.required<Loadable<Booking[]>>();
  readonly incidents = input.required<Loadable<Incident[]>>();
  readonly student = input(true);
  readonly now = input.required<Date>();
  readonly cancel = output<Booking>();

  protected readonly quota = STUDENT_QUOTA;

  protected readonly next = computed(() => {
    const state = this.upcoming();
    const booking = state.kind === 'ready' ? state.value[0] : undefined;
    if (!booking) {
      return null;
    }
    const date = parseDate(booking.date);
    return {
      booking,
      month: SHORT_MONTHS[date.getMonth()],
      day: String(date.getDate()).padStart(2, '0'),
      wd: WEEKDAYS[date.getDay()],
      when: relativeDay(date, this.now()),
      time: timeRange(booking),
      people: `${booking.attendees} personne${booking.attendees > 1 ? 's' : ''}`,
      duration: durationLabel(bookingMinutes(booking)),
    };
  });

  protected readonly count = computed(() => {
    const state = this.upcoming();
    const list = state.kind === 'ready' ? state.value : [];
    return Math.min(list.filter((b) => startOf(b) > this.now()).length, STUDENT_QUOTA);
  });

  protected readonly segments = computed(() => {
    const segment = RING / STUDENT_QUOTA;
    return Array.from({ length: STUDENT_QUOTA }, (_, i) => ({
      on: i < this.count(),
      dash: `${(segment - GAP).toFixed(2)} ${(RING - segment + GAP).toFixed(2)}`,
      offset: (-(i * segment) - GAP / 2).toFixed(2),
    }));
  });

  protected readonly stats = computed(() => {
    const state = this.incidents();
    const list = state.kind === 'ready' ? state.value : [];
    return {
      open: list.filter((i) => i.status === 'OUVERT').length,
      progress: list.filter((i) => i.status === 'EN_COURS').length,
      done: list.filter((i) => i.status === 'RESOLU').length,
    };
  });

  protected readonly latest = computed(() => {
    const state = this.incidents();
    if (state.kind !== 'ready') {
      return null;
    }
    const active = state.value
      .filter((i) => i.status === 'OUVERT' || i.status === 'EN_COURS')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (!active) {
      return null;
    }
    const days = Math.round(
      (startOfDay(this.now()).getTime() - startOfDay(new Date(active.createdAt)).getTime()) /
        86_400_000,
    );
    return {
      number: `#${String(active.id).padStart(4, '0')}`,
      label: `${active.roomCode} · ${CATEGORY_LABELS[active.category]}`,
      ago: days <= 0 ? "AUJOURD'HUI" : `IL Y A ${days} J`,
    };
  });
}
