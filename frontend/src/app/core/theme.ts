import { DOCUMENT, Injectable, inject, signal } from '@angular/core';

export type ThemeName = 'sombre' | 'clair';

const STORAGE_KEY = 'smartcampus.theme';

@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly document = inject(DOCUMENT);
  readonly current = signal<ThemeName>(
    localStorage.getItem(STORAGE_KEY) === 'clair' ? 'clair' : 'sombre',
  );

  constructor() {
    this.apply(this.current());
  }

  toggle(): void {
    const next: ThemeName = this.current() === 'sombre' ? 'clair' : 'sombre';
    localStorage.setItem(STORAGE_KEY, next);
    this.current.set(next);
    this.apply(next);
  }

  private apply(theme: ThemeName): void {
    this.document.documentElement.dataset['theme'] = theme;
  }
}
