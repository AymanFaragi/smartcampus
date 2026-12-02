import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-brand',
  imports: [RouterLink],
  template: `
    <a class="brand" routerLink="/" aria-label="SmartCampus, accueil">
      <span class="mark" aria-hidden="true"
        ><i class="gold"></i><i></i><i></i><i class="rust"></i
      ></span>
      <span class="name">SmartCampus</span>
    </a>
  `,
  styles: `
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      color: var(--text);
      text-decoration: none;
    }
    .mark {
      display: grid;
      grid-template-columns: repeat(2, 8px);
      gap: 3px;
    }
    .mark i {
      width: 8px;
      height: 8px;
      border-radius: 2px;
      border: 1px solid var(--muted);
    }
    .mark .gold {
      background: var(--gold);
      border-color: var(--gold);
    }
    .mark .rust {
      background: var(--rust);
      border-color: var(--rust);
    }
    .name {
      font-family: var(--font-title);
      font-stretch: 125%;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      font-size: 0.85rem;
    }
  `,
})
export class Brand {}
