import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Brand } from '../../layout/brand/brand';
import { ThemeToggle } from '../../layout/theme-toggle/theme-toggle';

@Component({
  selector: 'app-landing',
  imports: [RouterLink, Brand, ThemeToggle],
  templateUrl: './landing.html',
  styleUrl: './landing.scss',
})
export class Landing {
  protected readonly steps = [
    {
      code: '01',
      name: 'Cherchez',
      text: 'Filtrez les salles par capacité, équipement et créneau libre.',
    },
    {
      code: '02',
      name: 'Réservez',
      text: 'Choisissez un créneau de 30 minutes à 4 heures, la réservation est confirmée tout de suite.',
    },
    {
      code: '03',
      name: 'Signalez',
      text: "Un vidéoprojecteur en panne ? Signalez-le, l'administration est prévenue.",
    },
  ];
  protected readonly open = signal<string | null>(null);
  protected readonly year = new Date().getFullYear();

  protected toggle(code: string): void {
    this.open.update((current) => (current === code ? null : code));
  }
}
