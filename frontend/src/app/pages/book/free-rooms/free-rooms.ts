import { Component, computed, input, linkedSignal, output } from '@angular/core';

import { EQUIPMENT_LABELS, Room, location, problemLabel } from '../../../core/api/rooms';
import { EquipmentIcon } from '../../rooms/equipment-icon/equipment-icon';
import { Busy, SLOTS, durationLabel, overlaps, slotTime } from '../book-logic';

@Component({
  selector: 'app-free-rooms',
  imports: [EquipmentIcon],
  templateUrl: './free-rooms.html',
  styleUrl: './free-rooms.css',
})
export class FreeRooms {
  readonly rooms = input.required<readonly Room[]>();
  readonly busy = input.required<Map<number, Busy[]>>();
  readonly start = input.required<number>();
  readonly end = input.required<number>();
  readonly people = input.required<number>();
  readonly selected = input<number | null>(null);
  readonly failed = input<number | null>(null);
  readonly failure = input<'taken' | 'gone' | null>(null);

  readonly choose = output<number>();

  /** Détails ouverts : ceux de la salle choisie par défaut. */
  protected readonly open = linkedSignal(() => this.selected());

  protected readonly rows = computed(() => {
    const start = this.start();
    const end = this.end();
    return this.rooms().map((room, i) => {
      const busy = this.busy().get(room.id) ?? [];
      const gone = room.id === this.failed();
      let free = 0;
      for (let s = 0; s < SLOTS; s++) {
        if (!overlaps(busy, s, s + 1) && (s < start || s >= end)) {
          free++;
        }
      }
      return {
        room,
        ix: String(i + 1).padStart(2, '0'),
        loc: location(room),
        problem: room.openIncidents ? problemLabel(room.openIncidents) : '',
        equipment: room.equipment.map((kind) => ({ kind, name: EQUIPMENT_LABELS[kind] })),
        equipmentTitle:
          room.equipment.map((kind) => EQUIPMENT_LABELS[kind]).join(', ') || 'Aucun équipement',
        fit: Math.round(Math.min(1, this.people() / room.capacity) * 100),
        segments: busy.map((b) => `${b.start + 1} / ${b.end + 1}`),
        slotCol: `${start + 1} / ${end + 1}`,
        gone,
        taken: gone && this.failure() === 'taken',
        selected: room.id === this.selected() && !gone,
        button:
          room.id === this.selected() && !gone
            ? 'Choisie'
            : gone
              ? this.failure() === 'taken'
                ? 'DÉJÀ PRISE'
                : 'RETIRÉE'
              : 'Choisir',
        dayFree: `${free ? durationLabel(free) : 'AUCUNE HEURE'} LIBRE${free > 2 ? 'S' : ''} EN PLUS DE VOTRE CRÉNEAU`,
        delay: Math.min(i, 12) * 50,
      };
    });
  });

  protected readonly slotLabel = computed(
    () => `${slotTime(this.start())}–${slotTime(this.end())}`,
  );
  protected readonly countLabel = computed(() => {
    const n = this.rooms().filter((r) => r.id !== this.failed()).length;
    return `${n} SALLE${n > 1 ? 'S' : ''} LIBRE${n > 1 ? 'S' : ''}`;
  });

  protected toggle(id: number): void {
    this.open.update((open) => (open === id ? null : id));
  }

  protected pick(id: number): void {
    this.open.set(id);
    this.choose.emit(id);
  }
}
