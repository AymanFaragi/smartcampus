import { Observable, catchError, map, of, startWith } from 'rxjs';

/** Donnée chargée par appel HTTP : chaque bloc du tableau de bord s'affiche indépendamment. */
export type Loadable<T> = { kind: 'loading' } | { kind: 'ready'; value: T } | { kind: 'error' };

export function loadable<T>(source: Observable<T>): Observable<Loadable<T>> {
  return source.pipe(
    map((value): Loadable<T> => ({ kind: 'ready', value })),
    catchError(() => of<Loadable<T>>({ kind: 'error' })),
    startWith<Loadable<T>>({ kind: 'loading' }),
  );
}

export function valueOf<T>(state: Loadable<T>, fallback: T): T {
  return state.kind === 'ready' ? state.value : fallback;
}
