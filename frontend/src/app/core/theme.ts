import { DOCUMENT, Injectable, inject, signal } from '@angular/core';

export type ThemeName = 'sombre' | 'clair';
/** Choix de l'utilisateur ; « systeme » suit le réglage du navigateur. */
export type ThemePreference = ThemeName | 'systeme';

const STORAGE_KEY = 'smartcampus.theme';
const LIGHT_QUERY = '(prefers-color-scheme: light)';

function storedPreference(): ThemePreference {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === 'clair' || stored === 'systeme' ? stored : 'sombre';
}

@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly document = inject(DOCUMENT);
  private readonly media = this.document.defaultView?.matchMedia?.(LIGHT_QUERY) ?? null;

  readonly preference = signal<ThemePreference>(storedPreference());
  readonly current = signal<ThemeName>(this.resolve(this.preference()));

  constructor() {
    this.apply(this.current());
    this.media?.addEventListener?.('change', () => {
      if (this.preference() === 'systeme') {
        this.set(this.resolve('systeme'));
      }
    });
  }

  toggle(): void {
    this.choose(this.current() === 'sombre' ? 'clair' : 'sombre');
  }

  choose(preference: ThemePreference): void {
    localStorage.setItem(STORAGE_KEY, preference);
    this.preference.set(preference);
    this.set(this.resolve(preference));
  }

  private resolve(preference: ThemePreference): ThemeName {
    if (preference !== 'systeme') {
      return preference;
    }
    return this.media?.matches ? 'clair' : 'sombre';
  }

  private set(theme: ThemeName): void {
    this.current.set(theme);
    this.apply(theme);
  }

  private apply(theme: ThemeName): void {
    this.document.documentElement.dataset['theme'] = theme;
  }
}
