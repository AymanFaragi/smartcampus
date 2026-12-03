import { Component, input } from '@angular/core';

import { Equipment } from '../../core/rooms';

/** Pictogramme d'un équipement (trait, couleur du texte). */
@Component({
  selector: 'app-equipment-icon',
  host: { class: 'inline-flex flex-none' },
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      @switch (kind()) {
        @case ('PROJECTEUR') {
          <rect x="2.5" y="8" width="19" height="9" rx="2.5" />
          <circle cx="15.5" cy="12.5" r="2.5" />
          <path d="M6 12.5h4M5 17v2M19 17v2" />
        }
        @case ('TABLEAU_BLANC') {
          <rect x="3" y="4" width="18" height="12" rx="1.5" />
          <path d="M8 20l2-4M16 20l-2-4M7 9l3 2 3-3 4 3" />
        }
        @case ('ORDINATEURS') {
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M9 20h6M12 16v4" />
        }
        @case ('VISIO') {
          <rect x="2.5" y="6.5" width="13" height="11" rx="2.5" />
          <path d="M15.5 10.5l6-3v9l-6-3" />
        }
      }
    </svg>
  `,
})
export class EquipmentIcon {
  readonly kind = input.required<Equipment>();
  readonly size = input(16);
}
