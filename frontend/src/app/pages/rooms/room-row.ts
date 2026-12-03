import { Component, computed, input, model } from '@angular/core';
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

/** Ligne numérotée de la vue « Liste » ; le « + » déplie les équipements et les problèmes. */
@Component({
  selector: 'app-room-row',
  imports: [RouterLink, EquipmentIcon],
  templateUrl: './room-row.html',
  styleUrl: './room-row.css',
  host: { role: 'article', '[class.open]': 'open()', '[attr.aria-label]': 'room().code' },
})
export class RoomRow {
  readonly room = input.required<Room>();
  readonly index = input.required<string>();
  readonly open = model(false);

  protected readonly location = location;
  protected readonly problemLabel = problemLabel;
  protected readonly typeShort = ROOM_TYPES_SHORT;
  protected readonly labels = EQUIPMENT_LABELS;
  protected readonly all = EQUIPMENT;
  protected readonly capacity = computed(() => capacityPercent(this.room().capacity));
  protected readonly equipmentAria = computed(
    () =>
      'Équipements : ' +
      (this.room()
        .equipment.map((kind) => EQUIPMENT_LABELS[kind])
        .join(', ') || 'aucun'),
  );
}
