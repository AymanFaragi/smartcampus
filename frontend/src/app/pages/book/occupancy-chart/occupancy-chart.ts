import { Component, computed, input, output } from '@angular/core';

import { Room } from '../../../core/api/rooms';
import { Busy, SLOTS, slotTime } from '../book-logic';

type Row =
  | { kind: 'group'; key: string; row: number; n: number; label: string; busy: boolean }
  | {
      kind: 'room';
      key: string;
      row: number;
      room: Room;
      busy: string[];
      free: boolean;
      delay: number;
    };

/** Colonne CSS d'une demi-heure (la colonne 1 porte le nom des salles). */
function col(start: number, end: number): string {
  return `${start + 2} / ${end + 2}`;
}

@Component({
  selector: 'app-occupancy-chart',
  templateUrl: './occupancy-chart.html',
  styleUrl: './occupancy-chart.css',
})
export class OccupancyChart {
  readonly free = input.required<readonly Room[]>();
  readonly taken = input.required<readonly Room[]>();
  readonly busy = input.required<Map<number, Busy[]>>();
  readonly start = input.required<number>();
  readonly end = input.required<number>();
  readonly valid = input.required<boolean>();
  readonly firstFree = input.required<number>();
  readonly dayLabel = input.required<string>();
  readonly people = input.required<number>();

  readonly pick = output<number>();

  protected readonly hours = Array.from({ length: SLOTS / 2 }, (_, h) => ({
    slot: h * 2,
    col: `${2 + h * 2} / span 2`,
    label: slotTime(h * 2).slice(0, 2) + 'H',
  }));

  protected readonly band = computed(() => col(this.start(), Math.min(this.end(), SLOTS)));
  protected readonly bandLabel = computed(
    () => `${slotTime(this.start())}–${slotTime(Math.min(this.end(), SLOTS))}`,
  );

  protected readonly rows = computed(() => {
    const rows: Row[] = [];
    let row = 2;
    let nth = 0;
    const add = (rooms: readonly Room[], label: string, busy: boolean) => {
      if (!rooms.length) {
        return;
      }
      const plural = rooms.length > 1 ? 'S' : '';
      rows.push({
        kind: 'group',
        key: label,
        row: row++,
        n: rooms.length,
        label: label.replace('*', plural),
        busy,
      });
      for (const room of rooms) {
        rows.push({
          kind: 'room',
          key: String(room.id),
          row: row++,
          room,
          busy: (this.busy().get(room.id) ?? []).map((b) => col(b.start, b.end)),
          free: !busy,
          delay: Math.min(nth++, 20) * 35,
        });
      }
    };
    add(this.free(), ' LIBRE* SUR VOTRE CRÉNEAU', false);
    add(this.taken(), ' OCCUPÉE* SUR CE CRÉNEAU', true);
    return rows;
  });

  protected readonly template = computed(
    () =>
      '56px ' +
      this.rows()
        .map((r) => (r.kind === 'group' ? '36px' : '44px'))
        .join(' '),
  );
  protected readonly hitRows = computed(() => `2 / ${this.rows().length + 2}`);
  protected readonly pastCol = computed(() => `2 / ${Math.min(this.firstFree(), SLOTS) + 2}`);

  protected readonly hits = computed(() =>
    Array.from({ length: SLOTS }, (_, slot) => ({
      slot,
      col: String(slot + 2),
      off: slot < this.firstFree(),
      aria: `Commencer à ${slotTime(slot)}`,
    })),
  );

  protected readonly title = computed(() => {
    if (!this.valid()) {
      return { main: 'Créneau à corriger', sub: '' };
    }
    const n = this.free().length;
    const sub = `de ${slotTime(this.start())} à ${slotTime(this.end())}.`;
    return n
      ? { main: `${n} salle${n > 1 ? 's' : ''} libre${n > 1 ? 's' : ''}`, sub }
      : { main: 'Aucune salle libre', sub };
  });

  protected readonly poolLabel = computed(() => {
    const n = this.free().length + this.taken().length;
    return `${n} SALLE${n > 1 ? 'S' : ''} POUR ${this.people()} PERS.`;
  });

  protected isOn(slot: number): boolean {
    return this.valid() && slot + 1 >= this.start() && slot < this.end();
  }
}
