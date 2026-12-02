import { Location } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

const ROWS = [
  [3, 4, 2],
  [2, 5, 3],
  [4, 2, 4],
  [3, 3, 2],
];

/** Pages 404 et 403 : un grand code et une grille de créneaux dont l'un est vide (404) ou verrouillé (403). */
@Component({
  selector: 'app-error-page',
  imports: [RouterLink],
  templateUrl: './error-page.html',
  styleUrl: './error-page.scss',
})
export class ErrorPage {
  readonly code = input.required<'404' | '403'>();

  private readonly router = inject(Router);
  protected readonly location = inject(Location);
  protected readonly path = this.router.url;

  protected readonly notFound = computed(() => this.code() === '404');

  protected readonly grid = computed(() =>
    ROWS.map((row, r) =>
      row.map((flex, c) => {
        const hit = r === 1 && c === 1;
        const kind = hit ? (this.notFound() ? 'gap' : 'lockd') : (r + c) % 3 === 0 ? 'mid' : '';
        return { flex, kind, delay: `${r * 80 + c * 50}ms` };
      }),
    ),
  );
}
