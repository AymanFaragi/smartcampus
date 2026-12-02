import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <section class="system-page">
      <p class="code">404</p>
      <p class="lede">Cette page n'existe pas.</p>
      <a class="btn btn-gold" routerLink="/tableau-de-bord">Retour au tableau de bord</a>
    </section>
  `,
})
export class NotFound {}
