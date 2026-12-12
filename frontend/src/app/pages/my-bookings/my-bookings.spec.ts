import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Booking } from '../../core/api/bookings';
import { Role } from '../../core/auth/session';
import { fakeToken } from '../../testing';
import { MyBookings, durationLabel, toRow } from './my-bookings';

// Lundi 7 décembre 2026, 9 h (heure locale)
const NOW = new Date(2026, 11, 7, 9, 0);

function booking(id: number, overrides: Partial<Booking> = {}): Booking {
  return {
    id,
    roomId: 101,
    roomCode: 'B-204',
    userEmail: 'amina.bennani@usms.ac.ma',
    date: '2026-12-08',
    start: '10:00:00',
    end: '12:00:00',
    attendees: 12,
    purpose: 'Révision en groupe — Réseaux',
    status: 'CONFIRMED',
    cancellationReason: null,
    createdAt: '2026-12-01T10:00:00',
    cancelledAt: null,
    ...overrides,
  };
}

const LIST: Booking[] = [
  booking(1, { date: '2026-12-10', roomCode: 'C-105' }),
  booking(2, { date: '2026-12-08' }),
  booking(3, { date: '2026-12-03', purpose: 'TP Java' }),
  booking(4, {
    date: '2026-12-09',
    status: 'CANCELLED',
    cancellationReason: 'ROOM_DEACTIVATED',
    cancelledAt: '2026-12-05T08:00:00',
  }),
];

describe('MyBookings', () => {
  let fixture: ComponentFixture<MyBookings>;
  let http: HttpTestingController;

  async function open(role: Role = 'ETUDIANT'): Promise<void> {
    localStorage.clear();
    localStorage.setItem('smartcampus.token', fakeToken(role));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MyBookings);
    await fixture.whenStable();
  }

  async function load(list: Booking[] = LIST): Promise<void> {
    http.expectOne('/api/bookings/me').flush(list);
    await fixture.whenStable();
  }

  function el(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function text(): string {
    return el().textContent ?? '';
  }

  function rows(): HTMLElement[] {
    return Array.from(el().querySelectorAll<HTMLElement>('article.row'));
  }

  async function click(element: Element | null | undefined): Promise<void> {
    (element as HTMLElement).click();
    await fixture.whenStable();
  }

  function button(label: string): HTMLButtonElement | undefined {
    return Array.from(el().querySelectorAll('button')).find((b) => b.textContent?.includes(label));
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  it('à venir : la plus proche d’abord, avec le quota étudiant', async () => {
    await open();
    expect(el().querySelector('[aria-busy=true]')).not.toBeNull();
    await load();

    expect(rows().map((r) => r.querySelector('.r-dt b')?.textContent)).toEqual(['08', '10']);
    expect(text()).toContain('2 / 3');
    expect(rows()[0].textContent).toContain('10:00–12:00');
    expect(rows()[0].textContent).toContain('2 H');
  });

  it('onglets : compteurs, passées et annulées avec le motif', async () => {
    await open();
    await load();
    const counts = Array.from(el().querySelectorAll('.seg .n')).map((n) => n.textContent?.trim());
    expect(counts).toEqual(['2', '1', '1']);

    await click(button('PASSÉES'));
    expect(rows()).toHaveLength(1);
    expect(text()).toContain('TERMINÉE');
    expect(text()).toContain('TP Java');
    expect(button('Annuler')).toBeUndefined();

    await click(button('ANNULÉES'));
    expect(text()).toContain('SALLE DÉSACTIVÉE');
  });

  it('annuler : la réservation disparaît et un message confirme', async () => {
    await open();
    await load();
    await click(rows()[0].querySelector('.btn-x'));
    expect(el().querySelector('[role=alertdialog]')?.textContent).toContain('B-204');

    await click(button('Oui, annuler'));
    const request = http.expectOne('/api/bookings/2/cancel');
    expect(request.request.method).toBe('POST');
    request.flush(booking(2, { status: 'CANCELLED', cancellationReason: 'USER' }));
    await fixture.whenStable();

    expect(el().querySelector('[role=alertdialog]')).toBeNull();
    expect(rows()).toHaveLength(1);
    expect(text()).toContain('Réservation annulée · B-204 · mar. 08 déc.');
    expect(text()).toContain('1 / 3');
  });

  it('annuler un créneau déjà commencé : message et bouton désactivé', async () => {
    await open();
    await load();
    await click(rows()[0].querySelector('.btn-x'));
    await click(button('Oui, annuler'));
    http
      .expectOne('/api/bookings/2/cancel')
      .flush(
        { status: 409, detail: 'La réservation a déjà commencé' },
        { status: 409, statusText: 'Conflict' },
      );
    await fixture.whenStable();

    expect(text()).toContain('Ce créneau a déjà commencé, il ne peut plus être annulé.');
    expect(button('Oui, annuler')?.disabled).toBe(true);
    expect(button('Fermer')).toBeDefined();
    expect(rows()).toHaveLength(2);
  });

  it('garder : ferme la fenêtre sans appel', async () => {
    await open();
    await load();
    await click(rows()[0].querySelector('.btn-x'));
    await click(button('Garder'));
    expect(el().querySelector('[role=alertdialog]')).toBeNull();
  });

  it('aucune réservation à venir : lien pour réserver', async () => {
    await open();
    await load([]);
    expect(text()).toContain('Aucune réservation à venir.');
    expect(el().querySelector('.empty a[href="/reserver"]')).not.toBeNull();
  });

  it('erreur de chargement : message et nouvel essai', async () => {
    await open();
    http.expectOne('/api/bookings/me').flush(null, { status: 500, statusText: 'Erreur' });
    await fixture.whenStable();
    expect(text()).toContain('Impossible de charger vos réservations.');

    await click(button('Réessayer'));
    await load();
    expect(rows()).toHaveLength(2);
  });

  it('enseignant : pas de quota affiché', async () => {
    await open('ENSEIGNANT');
    await load();
    expect(el().querySelector('.quota')).toBeNull();
  });

  it('réservation commencée : en cours, pas annulable', () => {
    const row = toRow(booking(9, { date: '2026-12-07', start: '08:30:00', end: '10:00:00' }), NOW);
    expect(row.tab).toBe('avenir');
    expect(row.status).toBe('EN COURS');
    expect(row.canCancel).toBe(false);
  });

  it('durées', () => {
    expect(durationLabel(30)).toBe('30 MIN');
    expect(durationLabel(60)).toBe('1 H');
    expect(durationLabel(90)).toBe('1 H 30');
  });
});
