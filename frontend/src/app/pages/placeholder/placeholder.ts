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
    <div class="mb-8 flex flex-wrap items-end justify-between gap-x-12 gap-y-4 max-lg:mb-6">
      <div>
        <p class="kicker mb-4">{{ page().kicker }}</p>
        <h1 class="page-title">
          @if (page().dim) {
            <span class="text-dim">{{ page().dim }}</span>
          }
          {{ page().title }}
        </h1>
      </div>
      @if (page().lede) {
        <p class="max-w-[28em] pb-2 text-[15px] text-dim">{{ page().lede }}</p>
      }
    </div>
    <div class="tile flex flex-col gap-3 px-6 py-12">
      <span class="mono-label">Bientôt disponible</span>
      <p class="font-display text-[26px] leading-[1.1] font-light text-muted [font-stretch:108%]">
        Cette page arrive avec une prochaine version.
      </p>
    </div>
  `,
})
export class Placeholder {
  protected readonly page = toSignal(
    inject(ActivatedRoute).data.pipe(map((data) => data['page'] as PageInfo)),
    { requireSync: true },
  );
}
