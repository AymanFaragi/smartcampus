import { Component, computed, inject } from '@angular/core';

import { Theme } from '../../core/theme';

@Component({
  selector: 'app-theme-toggle',
  template: `
    <button
      type="button"
      class="icon-btn"
      aria-label="Basculer entre le thème clair et le thème sombre"
      (click)="theme.toggle()"
    >
      <svg
        class="transition-opacity duration-300"
        [class.opacity-0]="!light()"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4" />
        <path
          d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"
        />
      </svg>
      <svg
        class="transition-opacity duration-300"
        [class.opacity-0]="light()"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M19 15.6A8 8 0 0 1 8.4 5a8 8 0 1 0 10.6 10.6z" />
        <path d="M17 3.5v3M15.5 5h3M20.5 9v2M19.5 10h2" />
      </svg>
    </button>
  `,
})
export class ThemeToggle {
  protected readonly theme = inject(Theme);
  protected readonly light = computed(() => this.theme.current() === 'clair');
}
