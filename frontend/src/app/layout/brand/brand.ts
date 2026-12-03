import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Logo : une grille de créneaux dont un seul est pris (en cramoisi). */
@Component({
  selector: 'app-brand',
  imports: [RouterLink],
  template: `
    <a
      class="group inline-flex min-h-11 items-center gap-[9px] rounded-xl font-display text-[17px] font-semibold
        tracking-[-0.01em] whitespace-nowrap text-ink no-underline transition-colors focus-visible:text-accent-text"
      [routerLink]="link()"
      [attr.aria-label]="label()"
    >
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <g class="fill-current opacity-[0.32]">
          <rect x="2" y="3.5" width="9" height="5" rx="2.5" />
          <rect x="13" y="3.5" width="11" height="5" rx="2.5" />
          <rect x="2" y="10.5" width="5" height="5" rx="2.5" />
          <rect x="2" y="17.5" width="14" height="5" rx="2.5" />
          <rect x="18" y="17.5" width="6" height="5" rx="2.5" />
        </g>
        <rect
          class="fill-accent transition-[fill] group-hover:fill-accent-text group-focus-visible:fill-accent-text"
          x="9"
          y="10.5"
          width="15"
          height="5"
          rx="2.5"
        />
      </svg>
      <span>SmartCampus</span>
    </a>
  `,
})
export class Brand {
  readonly link = input('/');
  readonly label = input('SmartCampus, accueil');
}
