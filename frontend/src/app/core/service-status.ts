import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ServiceStatus {
  readonly unavailable = signal(false);
}
