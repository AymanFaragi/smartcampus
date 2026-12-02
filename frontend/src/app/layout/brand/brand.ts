import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Logo : une grille de créneaux dont un seul est pris (en cramoisi). */
@Component({
  selector: 'app-brand',
  imports: [RouterLink],
  template: `
    <a class="logo" [routerLink]="link()" [attr.aria-label]="label()">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <rect class="slot" x="2" y="3.5" width="9" height="5" rx="2.5" />
        <rect class="slot" x="13" y="3.5" width="11" height="5" rx="2.5" />
        <rect class="slot" x="2" y="10.5" width="5" height="5" rx="2.5" />
        <rect class="slot-on" x="9" y="10.5" width="15" height="5" rx="2.5" />
        <rect class="slot" x="2" y="17.5" width="14" height="5" rx="2.5" />
        <rect class="slot" x="18" y="17.5" width="6" height="5" rx="2.5" />
      </svg>
      <span>SmartCampus</span>
    </a>
  `,
  styles: `
    .logo {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      min-height: 44px;
      text-decoration: none;
      font: 600 17px var(--font-display);
      letter-spacing: -0.01em;
      white-space: nowrap;
      border-radius: 12px;
      color: var(--ink);
      transition: color 0.2s ease;
    }
    .slot {
      fill: currentColor;
      opacity: 0.32;
    }
    .slot-on {
      fill: var(--accent);
      transition: fill 0.2s ease;
    }
    .logo:hover .slot-on,
    .logo:focus-visible .slot-on {
      fill: var(--accent-text);
    }
    .logo:focus-visible {
      color: var(--accent-text);
    }
  `,
})
export class Brand {
  readonly link = input('/');
  readonly label = input('SmartCampus, accueil');
}
