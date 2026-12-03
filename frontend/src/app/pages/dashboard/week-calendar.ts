import { Component, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Booking } from '../../core/bookings';
import {
  FIRST_HOUR,
  HOURS,
  MONTHS,
  WEEKDAYS,
  addDays,
  bookingMinutes,
  durationLabel,
  hoursOf,
  isoDate,
  longDate,
  mondayOf,
  shortTime,
  timeRange,
} from './dates';

/** On réserve jusqu'à 30 jours à l'avance : quatre semaines suffisent. */
const WEEKS = 4;
const TITLES = ['Cette semaine', 'Semaine prochaine', 'Dans 2 semaines', 'Dans 3 semaines'];

interface Block {
  booking: Booking;
  top: number;
  length: number;
  size: 'tiny' | 'mid' | 'short' | 'tall';
  time: string;
  start: string;
  people: string;
  tip: string;
}

/** Calendrier de la semaine (lundi → samedi, 08:00 → 20:00) avec mes réservations. */
@Component({
  selector: 'app-week-calendar',
  imports: [RouterLink],
  templateUrl: './week-calendar.html',
  styleUrl: './week-calendar.css',
})
export class WeekCalendar {
  readonly bookings = input.required<readonly Booking[]>();
  readonly now = input.required<Date>();
  readonly opened = output<Booking>();

  protected readonly week = signal(0);
  protected readonly last = WEEKS - 1;
  protected readonly hours = Array.from({ length: HOURS }, (_, i) => ({
    offset: i,
    label: `${String(FIRST_HOUR + i).padStart(2, '0')}:00`,
    minor: (FIRST_HOUR + i) % 2 === 1,
  }));

  protected readonly title = computed(() => TITLES[this.week()]);

  protected readonly days = computed(() => {
    const monday = addDays(mondayOf(this.now()), 7 * this.week());
    const today = isoDate(this.now());
    return Array.from({ length: 6 }, (_, i) => {
      const date = addDays(monday, i);
      const iso = isoDate(date);
      return {
        iso,
        date,
        wd: WEEKDAYS[date.getDay()],
        n: date.getDate(),
        today: iso === today,
        blocks: this.bookings()
          .filter((b) => b.date === iso)
          .map((b) => this.block(b, date)),
      };
    });
  });

  /** « 1 – 6 DÉCEMBRE » */
  protected readonly range = computed(() => {
    const days = this.days();
    const first = days[0].date;
    const last = days[5].date;
    const month = (d: Date) => MONTHS[d.getMonth()].toUpperCase();
    return first.getMonth() === last.getMonth()
      ? `${first.getDate()} – ${last.getDate()} ${month(last)}`
      : `${first.getDate()} ${month(first)} – ${last.getDate()} ${month(last)}`;
  });

  protected readonly count = computed(() =>
    this.days().reduce((total, day) => total + day.blocks.length, 0),
  );

  protected readonly booked = computed(() => {
    const minutes = this.days()
      .flatMap((day) => day.blocks)
      .reduce((total, block) => total + bookingMinutes(block.booking), 0);
    const rest = minutes % 60;
    return `${Math.floor(minutes / 60)} H${rest ? ' ' + rest : ''}`;
  });

  /** Position de l'heure actuelle, en heures depuis 08:00 (bornée à la grille). */
  protected readonly nowOffset = computed(() => {
    const now = this.now();
    const hours = now.getHours() + now.getMinutes() / 60 - FIRST_HOUR;
    return Math.min(HOURS, Math.max(0, hours));
  });

  protected step(delta: number): void {
    this.week.update((week) => Math.min(this.last, Math.max(0, week + delta)));
  }

  private block(booking: Booking, date: Date): Block {
    const start = hoursOf(booking.start);
    const length = hoursOf(booking.end) - start;
    const minutes = bookingMinutes(booking);
    const name = booking.roomName ? ` · ${booking.roomName}` : '';
    return {
      booking,
      top: start - FIRST_HOUR,
      length,
      size: length <= 0.5 ? 'tiny' : length <= 1 ? 'mid' : length <= 1.5 ? 'short' : 'tall',
      time: timeRange(booking),
      start: shortTime(booking.start),
      people: `${booking.attendees} pers. · ${durationLabel(minutes).toUpperCase()}`,
      tip: `${booking.roomCode}${name} · ${longDate(date)} ${timeRange(booking)}`,
    };
  }
}
