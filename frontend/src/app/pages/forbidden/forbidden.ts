import { Location } from '@angular/common';
import { Component, inject } from '@angular/core';

@Component({
  selector: 'app-forbidden',
  template: `
    <section class="system-page">
      <p class="code">403</p>
      <p class="lede">Cette page est réservée à l'administration.</p>
      <button type="button" class="btn btn-glass" (click)="location.back()">Retour</button>
    </section>
  `,
})
export class Forbidden {
  protected readonly location = inject(Location);
}
