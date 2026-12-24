import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Booking } from '../../core/api/bookings';
import { addDays, isoDate } from '../../shared/dates';
import { AdminBookings } from './admin-bookings';

function booking(id: number, days: number, overrides: Partial<Booking> = {}): Booking {
  return {
    id,
    roomId: 4,
    roomCode: `A-10${id}`,
    userEmail: `user${id}@usms.ac.ma`,
    date: isoDate(addDays(new Date(), days)),
    start: '10:00:00',
    end: '12:00:00',
    attendees: 10,
    purpose: `Projet ${id}`,
    status: 'CONFIRMED',
    cancellationReason: null,
    createdAt: '2026-12-01T09:00:00',
    cancelledAt: null,
    ...overrides,
  };
}

// Même ordre que l'API : les plus récentes d'abord
const LIST: Booking[] = [
  booking(1, 5),
  booking(2, 2),
  booking(3, 1, { status: 'CANCELLED', cancellationReason: 'USER' }),
  booking(4, 1, { status: 'CANCELLED', cancellationReason: 'ROOM_DEACTIVATED' }),
  booking(5, -3),
];

describe('AdminBookings', () => {
  let fixture: ComponentFixture<AdminBookings>;
  let http: HttpTestingController;

  async function create(): Promise<void> {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminBookings);
    await fixture.whenStable();
  }

  async function open(): Promise<void> {
    await create();
    http.expectOne('/api/bookings').flush(LIST);
    await fixture.whenStable();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function rooms(): string[] {
    return Array.from(element().querySelectorAll('.row .r-rm')).map((a) => a.textContent!.trim());
  }

  function dialog(): HTMLElement | null {
    return element().querySelector('[role=alertdialog]');
  }

  async function click(label: string, root: ParentNode = element()): Promise<void> {
    Array.from(root.querySelectorAll('button'))
      .find((b) => b.textContent?.trim().startsWith(label))!
      .click();
    await fixture.whenStable();
  }

  afterEach(() => http?.verify());

  it('montre les réservations à venir de tous, la plus proche d’abord', async () => {
    await open();
    expect(rooms()).toEqual(['A-102', 'A-101']);
    const first = element().querySelector('.row')!.textContent!;
    expect(first).toContain('user2@usms.ac.ma');
    expect(first).toContain('10:00–12:00');
  });

  it('filtre les passées et les annulées, sans bouton Annuler', async () => {
    await open();
    await click('Passées');
    expect(rooms()).toEqual(['A-105']);
    expect(element().querySelector('.row .act')).toBeNull();

    await click('Annulées');
    expect(rooms()).toEqual(['A-103', 'A-104']);
    expect(element().querySelector('.row .act')).toBeNull();
    expect(element().textContent).toContain('PAR LE DEMANDEUR');
    expect(element().textContent).toContain('SALLE DÉSACTIVÉE');

    await click('Toutes');
    expect(rooms()).toHaveLength(5);
  });

  it('recherche par demandeur', async () => {
    await open();
    const search = element().querySelector<HTMLInputElement>('input[type=search]')!;
    search.value = 'USER1@';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(rooms()).toEqual(['A-101']);
  });

  it('annule après confirmation, puis recharge la liste', async () => {
    await open();
    await click('Annuler');
    expect(dialog()!.textContent).toContain('user2@usms.ac.ma');
    await click('Oui, annuler', dialog()!);

    const request = http.expectOne('/api/bookings/2/cancel');
    expect(request.request.method).toBe('POST');
    request.flush(booking(2, 2, { status: 'CANCELLED', cancellationReason: 'ADMIN' }));
    await fixture.whenStable();

    expect(dialog()).toBeNull();
    expect(element().textContent).toContain('Réservation annulée · A-102 · user2@usms.ac.ma');
    http.expectOne('/api/bookings').flush([LIST[0]]);
    await fixture.whenStable();
    expect(rooms()).toEqual(['A-101']);
  });

  it('« Garder » n’annule rien', async () => {
    await open();
    await click('Annuler');
    await click('Garder', dialog()!);
    expect(dialog()).toBeNull();
    http.expectNone('/api/bookings/2/cancel');
  });

  it('affiche le refus quand le créneau a commencé', async () => {
    await open();
    await click('Annuler');
    await click('Oui, annuler', dialog()!);
    http
      .expectOne('/api/bookings/2/cancel')
      .flush({ detail: 'La réservation a déjà commencé' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    expect(dialog()!.textContent).toContain('Ce créneau a déjà commencé');
  });

  it('propose de réessayer si le chargement échoue', async () => {
    await create();
    http.expectOne('/api/bookings').flush(null, { status: 503, statusText: 'Indisponible' });
    await fixture.whenStable();
    expect(element().textContent).toContain('Impossible de charger les réservations');
    await click('Réessayer');
    http.expectOne('/api/bookings').flush(LIST);
    await fixture.whenStable();
    expect(rooms()).toHaveLength(2);
  });
});
