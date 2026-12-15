import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';

import {
  CATEGORY_LABELS,
  Incident,
  Incidents,
  STATUS_LABELS,
  incidentNumber,
  isActive,
} from '../../core/api/incidents';
import { SHORT_MONTHS } from '../../shared/dates';
import { Loadable, loadable, valueOf } from '../../shared/loadable';

type Tab = 'actifs' | 'clos';

const TABS: { key: Tab; label: string; empty: string }[] = [
  { key: 'actifs', label: 'EN COURS', empty: 'Aucun signalement en cours.' },
  { key: 'clos', label: 'CLOS', empty: 'Aucun signalement clos.' },
];

export function dayMonth(iso: string): string {
  const date = new Date(iso);
  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;
}

@Component({
  selector: 'app-my-incidents',
  imports: [RouterLink],
  templateUrl: './my-incidents.html',
  styleUrl: './my-incidents.css',
})
export class MyIncidents {
  private readonly api = inject(Incidents);

  private readonly reloads = signal(0);
  protected readonly state = toSignal(
    toObservable(this.reloads).pipe(switchMap(() => loadable(this.api.mine()))),
    { initialValue: { kind: 'loading' } as Loadable<Incident[]> },
  );

  protected readonly tabs = TABS;
  protected readonly tab = signal<Tab>('actifs');
  protected readonly categories = CATEGORY_LABELS;
  protected readonly statuses = STATUS_LABELS;
  protected readonly number = incidentNumber;
  protected readonly dayMonth = dayMonth;

  private readonly all = computed(() => valueOf(this.state(), []));
  protected readonly counts = computed(() => ({
    actifs: this.all().filter(isActive).length,
    clos: this.all().filter((i) => !isActive(i)).length,
  }));
  protected readonly visible = computed(() =>
    this.all().filter((i) => isActive(i) === (this.tab() === 'actifs')),
  );
  protected readonly emptyText = computed(() => TABS.find((t) => t.key === this.tab())!.empty);

  protected retry(): void {
    this.reloads.update((n) => n + 1);
  }
}
