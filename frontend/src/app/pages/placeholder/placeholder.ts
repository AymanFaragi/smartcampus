import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';

export interface PageInfo {
  kicker: string;
  title: string;
  dim?: string;
  lede?: string;
}

/** Page d'attente : la route existe déjà, le contenu arrive avec la story correspondante. */
@Component({
  selector: 'app-placeholder',
  template: `
    <div class="head">
      <div>
        <p class="kicker">{{ page().kicker }}</p>
        <h1>
          @if (page().dim) {
            <span class="dim">{{ page().dim }}</span>
          }
          {{ page().title }}
        </h1>
      </div>
      @if (page().lede) {
        <p class="lede">{{ page().lede }}</p>
      }
    </div>
    <div class="tile empty">
      <span class="mono-label">Bientôt disponible</span>
      <p>Cette page arrive avec une prochaine version.</p>
    </div>
  `,
  styles: `
    .lede {
      max-width: 28em;
      padding-bottom: 8px;
      font-size: 15px;
      color: var(--dim);
    }
    .empty {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 48px 24px;
    }
    .empty p {
      font: 300 26px/1.1 var(--font-display);
      font-stretch: 108%;
      color: var(--muted);
    }
  `,
})
export class Placeholder {
  protected readonly page = toSignal(
    inject(ActivatedRoute).data.pipe(map((data) => data['page'] as PageInfo)),
    { requireSync: true },
  );
}
