import { Component } from '@angular/core';

import { Brand } from '../../layout/brand/brand';
import { ThemeToggle } from '../../layout/theme-toggle/theme-toggle';
import { ErrorPage } from '../error-page/error-page';

/** Page introuvable : affichée hors du shell, elle a sa propre pilule de navigation. */
@Component({
  selector: 'app-not-found',
  imports: [Brand, ErrorPage, ThemeToggle],
  host: { class: 'block min-h-screen bg-[image:var(--page-bg)]' },
  template: `
    <div class="sticky top-0 z-40 h-0">
      <div class="wrap">
        <header class="flex justify-center pt-4 max-lg:pt-3">
          <div
            class="glass-pill flex h-[60px] max-w-[1100px] flex-1 items-center rounded-full pr-2 pl-5 max-lg:h-14 max-lg:pl-4"
          >
            <app-brand />
            <div class="ml-auto"><app-theme-toggle /></div>
          </div>
        </header>
      </div>
    </div>
    <main class="pt-32 pb-24 max-lg:pt-26 max-lg:pb-16">
      <div class="wrap"><app-error-page code="404" /></div>
    </main>
  `,
})
export class NotFound {}
