import { Component } from '@angular/core';

import { Brand } from '../../layout/brand/brand';
import { ThemeToggle } from '../../layout/theme-toggle/theme-toggle';
import { ErrorPage } from '../error-page/error-page';

/** Page introuvable : affichée hors du shell, elle a sa propre pilule de navigation. */
@Component({
  selector: 'app-not-found',
  imports: [Brand, ErrorPage, ThemeToggle],
  template: `
    <div class="navbar">
      <div class="wrap">
        <header class="nav">
          <div class="pill not-found-pill">
            <app-brand />
            <div class="nav-right"><app-theme-toggle /></div>
          </div>
        </header>
      </div>
    </div>
    <main class="page">
      <div class="wrap"><app-error-page code="404" /></div>
    </main>
  `,
  styles: `
    :host {
      display: block;
      min-height: 100vh;
      background: var(--page-bg);
    }
    .not-found-pill {
      max-width: 1100px;
    }
    .page {
      padding: 128px 0 96px;
    }
    @media (max-width: 899px) {
      .page {
        padding: 104px 0 64px;
      }
    }
  `,
})
export class NotFound {}
