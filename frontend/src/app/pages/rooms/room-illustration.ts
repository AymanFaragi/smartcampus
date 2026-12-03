import { Component, input } from '@angular/core';

import { RoomType } from '../../core/rooms';

/** Pictogramme du type de salle, dessiné sur la couverture des tuiles et du détail. */
@Component({
  selector: 'app-room-illustration',
  host: { 'aria-hidden': 'true' },
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
    .l {
      fill: none;
      stroke: var(--line-strong);
      stroke-width: 2;
      stroke-linecap: round;
    }
    .f {
      fill: var(--inset);
      stroke: var(--line-strong);
      stroke-width: 2;
    }
    .a {
      fill: none;
      stroke: var(--accent-text);
      stroke-width: 2.5;
      stroke-linecap: round;
      opacity: 0.8;
    }
    .af {
      fill: var(--accent-text);
      opacity: 0.8;
    }
  `,
  template: `
    <svg viewBox="0 0 120 80">
      @switch (type()) {
        @case ('SALLE_COURS') {
          <path class="a" d="M24 14h72" />
          <rect class="f" x="24" y="32" width="20" height="10" rx="3" />
          <rect class="f" x="50" y="32" width="20" height="10" rx="3" />
          <rect class="f" x="76" y="32" width="20" height="10" rx="3" />
          <rect class="f" x="24" y="54" width="20" height="10" rx="3" />
          <rect class="f" x="50" y="54" width="20" height="10" rx="3" />
          <rect class="f" x="76" y="54" width="20" height="10" rx="3" />
        }
        @case ('AMPHI') {
          <path class="l" d="M16 68a44 44 0 0 1 88 0M32 68a28 28 0 0 1 56 0" />
          <path class="a" d="M48 68a12 12 0 0 1 24 0" />
        }
        @case ('LABO') {
          <rect class="f" x="28" y="10" width="64" height="42" rx="6" />
          <path class="a" d="M40 24h28M40 34h18" />
          <path class="l" d="M60 52v12M46 66h28" />
        }
        @case ('SALLE_REUNION') {
          <ellipse class="f" cx="60" cy="40" rx="30" ry="14" />
          <circle class="l" cx="60" cy="12" r="5" />
          <circle class="l" cx="60" cy="68" r="5" />
          <circle class="l" cx="18" cy="40" r="5" />
          <circle class="l" cx="102" cy="40" r="5" />
          <circle class="af" cx="60" cy="40" r="3" />
        }
      }
    </svg>
  `,
})
export class RoomIllustration {
  readonly type = input.required<RoomType>();
}
