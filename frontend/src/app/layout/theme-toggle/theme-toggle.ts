import { Component, inject } from '@angular/core';

import { Theme } from '../../core/theme';

@Component({
  selector: 'app-theme-toggle',
  template: `
    <button
      type="button"
      class="icon-button"
      (click)="theme.toggle()"
      [attr.aria-label]="
        theme.current() === 'sombre' ? 'Passer au thème clair' : 'Passer au thème sombre'
      "
    >
      {{ theme.current() === 'sombre' ? '☀' : '☾' }}
    </button>
  `,
})
export class ThemeToggle {
  protected readonly theme = inject(Theme);
}
