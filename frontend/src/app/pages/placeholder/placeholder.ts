import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';

export interface PageInfo {
  kicker: string;
  title: string;
  lede?: string;
}

/** Page d'attente : la route existe déjà, le contenu arrive avec la story correspondante. */
@Component({
  selector: 'app-placeholder',
  template: `
    <header class="page-header">
      <p class="kicker">{{ page().kicker }}</p>
      <h1>{{ page().title }}</h1>
      @if (page().lede) {
        <p class="lede">{{ page().lede }}</p>
      }
    </header>
    <p class="empty mono">Bientôt disponible</p>
  `,
  styles: `
    .empty {
      padding: 2rem 0;
      border-top: 1px solid var(--line);
      color: var(--dim);
    }
  `,
})
export class Placeholder {
  protected readonly page = toSignal(
    inject(ActivatedRoute).data.pipe(map((data) => data['page'] as PageInfo)),
    {
      requireSync: true,
    },
  );
}
