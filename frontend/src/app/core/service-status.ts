import { Injectable, signal } from '@angular/core';

/** Passe à « indisponible » quand la gateway répond 503 ; le bandeau global s'appuie dessus. */
@Injectable({ providedIn: 'root' })
export class ServiceStatus {
  readonly unavailable = signal(false);
}
