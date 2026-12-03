import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  EQUIPMENT,
  EQUIPMENT_LABELS,
  ROOM_TYPES_SHORT,
  Room,
  capacityPercent,
  location,
  problemLabel,
} from '../../core/rooms';
import { EquipmentIcon } from './equipment-icon';
import { RoomIllustration } from './room-illustration';

/** Tuile de la vue « Grille » : couverture illustrée, capacité, équipements et actions. */
@Component({
  selector: 'app-room-card',
  imports: [RouterLink, EquipmentIcon, RoomIllustration],
  templateUrl: './room-card.html',
  styleUrl: './room-card.css',
  host: { role: 'article', '[attr.aria-label]': 'aria()' },
})
export class RoomCard {
  readonly room = input.required<Room>();

  protected readonly location = location;
  protected readonly problemLabel = problemLabel;
  protected readonly typeShort = ROOM_TYPES_SHORT;
  protected readonly capacity = computed(() => capacityPercent(this.room().capacity));
  protected readonly aria = computed(
    () => `${this.room().code}, ${this.room().name}, ${this.room().capacity} places`,
  );
  protected readonly equipment = computed(() =>
    EQUIPMENT.map((kind) => {
      const has = this.room().equipment.includes(kind);
      return { kind, has, tip: EQUIPMENT_LABELS[kind] + (has ? '' : ' : non') };
    }),
  );
  protected readonly equipmentAria = computed(
    () =>
      'Équipements : ' +
      (this.room()
        .equipment.map((kind) => EQUIPMENT_LABELS[kind])
        .join(', ') || 'aucun'),
  );
}
