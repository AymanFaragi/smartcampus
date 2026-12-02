import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Brand } from '../../layout/brand/brand';
import { Planner } from '../../layout/planner/planner';
import { ThemeToggle } from '../../layout/theme-toggle/theme-toggle';

interface Step {
  code: string;
  name: string;
  meta: string[];
  goal: string;
  tags: string[];
  range: number;
}

@Component({
  selector: 'app-landing',
  imports: [RouterLink, Brand, Planner, ThemeToggle],
  templateUrl: './landing.html',
  styleUrl: './landing.scss',
  host: { '(window:scroll)': 'onScroll()' },
})
export class Landing {
  protected readonly steps: Step[] = [
    {
      code: '01',
      name: 'Cherchez',
      meta: ['LUN–SAM', '8H–20H'],
      goal: "Indiquez la date, l'heure et le nombre de personnes : seules les salles libres s'affichent.",
      tags: ['Bâtiment', 'Capacité', 'Équipements', 'Sans problème signalé'],
      range: 0,
    },
    {
      code: '02',
      name: 'Réservez',
      meta: ['30 MIN À 4 H', "JUSQU'À 30 JOURS"],
      goal: 'Choisissez une salle et confirmez : la réservation est enregistrée tout de suite.',
      tags: ['Confirmation immédiate', 'Annulable avant le début', 'Mes réservations'],
      range: 33.3,
    },
    {
      code: '03',
      name: 'Signalez',
      meta: ['5 CATÉGORIES', 'SUIVI'],
      goal: "Un projecteur en panne ? Signalez-le et suivez la réparation jusqu'à sa résolution.",
      tags: ['Équipement', 'Propreté', 'Chauffage', 'Électricité'],
      range: 66.6,
    },
  ];

  protected readonly open = signal<string | null>('02');
  protected readonly scrolled = signal(false);
  protected readonly year = new Date().getFullYear();

  protected toggle(code: string): void {
    this.open.update((current) => (current === code ? null : code));
  }

  protected onScroll(): void {
    this.scrolled.set(window.scrollY > 24);
  }
}
