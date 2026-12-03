import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Account } from '../../core/accounts';
import { Incident, IncidentPriority } from '../../core/incidents';
import { LONG_WEEKDAYS, MONTHS, addDays, isoDate, startOfDay } from './dates';
import { Loadable, valueOf } from './loadable';

const BAR_MAX = 60;
const LEVELS: { priority: IncidentPriority; label: string }[] = [
  { priority: 'HAUTE', label: 'Haute' },
  { priority: 'NORMALE', label: 'Normale' },
  { priority: 'BASSE', label: 'Basse' },
];

/** Rangée « À traiter » de l'administrateur. */
@Component({
  selector: 'app-admin-tiles',
  imports: [RouterLink],
  templateUrl: './admin-tiles.html',
  styleUrl: './admin-tiles.css',
})
export class AdminTiles {
  /** Signalements ouverts. */
  readonly incidents = input.required<Loadable<Incident[]>>();
  /** Comptes actuellement verrouillés. */
  readonly locked = input.required<Loadable<Account[]>>();
  readonly now = input.required<Date>();
  readonly unlock = output<Account>();

  private readonly open = computed(() => {
    const state = this.incidents();
    return state.kind === 'ready' ? state.value : [];
  });

  protected readonly accounts = computed(() => valueOf(this.locked(), []));
  protected readonly total = computed(() => this.open().length);

  protected readonly today = computed(() => {
    const today = isoDate(this.now());
    return this.open().filter((i) => isoDate(new Date(i.createdAt)) === today).length;
  });

  /** Nouveaux signalements ouverts sur les 7 derniers jours, aujourd'hui compris. */
  protected readonly week = computed(() => {
    const today = startOfDay(this.now());
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
    const counts = days.map(
      (day) => this.open().filter((i) => isoDate(new Date(i.createdAt)) === isoDate(day)).length,
    );
    const max = Math.max(1, ...counts);
    return days.map((day, i) => ({
      letter: LONG_WEEKDAYS[day.getDay()][0].toUpperCase(),
      count: counts[i],
      height: counts[i] ? Math.max(6, Math.round((counts[i] / max) * BAR_MAX)) : 2,
      tip: `${day.getDate()} ${MONTHS[day.getMonth()]} · ${counts[i]} signalement${counts[i] > 1 ? 's' : ''}`,
    }));
  });

  protected readonly weekAria = computed(
    () =>
      'Nouveaux signalements par jour, 7 derniers jours : ' +
      this.week()
        .map((d) => d.tip)
        .join(', '),
  );

  protected readonly levels = computed(() => {
    const counts = LEVELS.map((l) => this.open().filter((i) => i.priority === l.priority).length);
    const max = Math.max(1, ...counts);
    return LEVELS.map((l, i) => ({
      ...l,
      count: counts[i],
      width: Math.round((counts[i] / max) * 100),
    }));
  });

  protected until(account: Account): string {
    const date = new Date(account.lockedUntil!);
    const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
    return `JUSQU'À ${time} · ${account.failedAttempts} ÉCHECS`;
  }
}
