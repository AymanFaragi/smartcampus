import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Account } from '../../core/api/accounts';
import { Booking } from '../../core/api/bookings';
import { Incident } from '../../core/api/incidents';
import { Role } from '../../core/auth/session';
import { fakeToken } from '../../testing';
import { Dashboard, firstName } from './dashboard';

const NOW = new Date(2026, 10, 30, 9, 40);

function booking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 1,
    roomId: 4,
    roomCode: 'A-204',
    roomName: 'Labo informatique',
    userEmail: 'amina.bennani@usms.ac.ma',
    date: '2026-12-02',
    start: '10:00',
    end: '12:00',
    attendees: 25,
    purpose: 'Révision',
    status: 'CONFIRMED',
    cancellationReason: null,
    createdAt: '2026-11-25T10:00:00',
    cancelledAt: null,
    ...overrides,
  };
}

function incident(overrides: Partial<Incident> = {}): Incident {
  return {
    id: 42,
    roomId: 4,
    roomCode: 'C-010',
    category: 'EQUIPEMENT',
    description: 'Projecteur en panne',
    priority: 'NORMALE',
    status: 'OUVERT',
    createdAt: '2026-11-27T10:00:00',
    ...overrides,
  };
}

describe('firstName', () => {
  it('prénom tiré de l’adresse', () => {
    expect(firstName('amina.bennani@usms.ac.ma')).toBe('Amina');
    expect(firstName('admin@usms.ac.ma')).toBe('Admin');
  });
});

describe('Dashboard', () => {
  let fixture: ComponentFixture<Dashboard>;
  let http: HttpTestingController;

  async function open(role: Role = 'ETUDIANT'): Promise<void> {
    localStorage.setItem('smartcampus.token', fakeToken(role, 3600 * 24 * 365 * 5));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Dashboard);
    await fixture.whenStable();
  }

  async function flush(url: string, body: object): Promise<void> {
    http.expectOne(url).flush(body);
    await fixture.whenStable();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function text(): string {
    return element().textContent ?? '';
  }

  async function click(label: string): Promise<void> {
    Array.from(element().querySelectorAll<HTMLElement>('button, a'))
      .find((b) => b.textContent?.trim() === label)!
      .click();
    await fixture.whenStable();
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
    localStorage.clear();
  });

  it('étudiant : semaine, prochaine réservation, quota et signalements', async () => {
    await open();
    await flush('/api/bookings/me', [
      booking(),
      booking({ id: 2, roomCode: 'B-204', date: '2026-12-04', start: '14:00', end: '15:30' }),
      booking({ id: 3, status: 'CANCELLED', date: '2026-12-03' }),
    ]);
    await flush('/api/incidents/me', [
      incident(),
      incident({ id: 43, status: 'EN_COURS', createdAt: '2026-11-20T10:00:00' }),
      incident({ id: 44, status: 'RESOLU' }),
    ]);

    expect(text()).toContain('Bonjour, Amina.');
    expect(text()).toContain('Lundi 30 novembre · 09:40');
    expect(text()).toContain('Vous avez 2 réservations cette semaine.');
    expect(text()).toContain('30 NOVEMBRE – 5 DÉCEMBRE');
    expect(element().querySelectorAll('.blk').length).toBe(2);
    expect(text()).toContain('3 H 30 RÉSERVÉES');

    expect(text()).toContain('DANS 2 JOURS');
    expect(text()).toContain('A-204 · 10:00–12:00');
    expect(text()).toContain('25 personnes');
    expect(text()).toContain('2 réservations à venir');
    expect(text()).toContain('Vous pouvez encore en réserver 1.');
    expect(element().querySelectorAll('.dial circle.on').length).toBe(2);

    const stats = Array.from(element().querySelectorAll('.stat .n')).map((n) => n.textContent);
    expect(stats).toEqual(['1', '1', '1']);
    expect(text()).toContain('#0042C-010 · Équipement');
    expect(text()).toContain('IL Y A 3 J');
    expect(element().querySelector('app-admin-tiles')).toBeNull();
  });

  it('annuler la prochaine réservation : confirmation, appel, rechargement', async () => {
    await open();
    await flush('/api/bookings/me', [booking()]);
    await flush('/api/incidents/me', []);

    await click('Annuler');
    expect(text()).toContain(
      'Annuler la réservation du mercredi 2 décembre, 10:00–12:00, salle A-204 ?',
    );
    await click('Oui, annuler');
    const request = http.expectOne('/api/bookings/1/cancel');
    expect(request.request.method).toBe('POST');
    request.flush(booking({ status: 'CANCELLED' }));
    await fixture.whenStable();

    await flush('/api/bookings/me', [booking({ status: 'CANCELLED' })]);
    expect(text()).toContain('Réservation annulée');
    expect(text()).toContain('Rien de prévu.');
    expect(text()).toContain('Aucune réservation cette semaine.');
  });

  it('quota : une réservation déjà commencée ne compte plus', async () => {
    await open();
    await flush('/api/bookings/me', [
      booking({ date: '2026-11-30', start: '09:00:00', end: '11:00:00' }),
      booking({ id: 2 }),
    ]);
    await flush('/api/incidents/me', []);

    expect(element().querySelectorAll('.dial circle.on').length).toBe(1);
    expect(text()).toContain('Vous pouvez encore en réserver 2.');
  });

  it('un bloc du calendrier ouvre le détail', async () => {
    await open();
    await flush('/api/bookings/me', [booking()]);
    await flush('/api/incidents/me', []);

    element().querySelector<HTMLButtonElement>('.blk')!.click();
    await fixture.whenStable();
    const dialog = element().querySelector('[role=dialog]')!;
    expect(dialog.textContent).toContain('MER 2 DÉC. · DANS 2 JOURS');
    expect(dialog.textContent).toContain('2 h');
  });

  it('services indisponibles : chaque bloc le signale', async () => {
    await open();
    http.expectOne('/api/bookings/me').flush(null, { status: 404, statusText: 'Introuvable' });
    http.expectOne('/api/incidents/me').flush(null, { status: 404, statusText: 'Introuvable' });
    await fixture.whenStable();

    expect(text()).toContain('Les réservations sont indisponibles pour le moment.');
    expect(text()).toContain('Réservations indisponibles pour le moment.');
    expect(text()).toContain('Signalements indisponibles pour le moment.');
    expect(element().querySelector('app-quick-search')).not.toBeNull();
  });

  it('administrateur : « À traiter » et déverrouillage', async () => {
    await open('ADMIN');
    const locked: Account = {
      id: 9,
      email: 'm.bennani@usms.ac.ma',
      role: 'ETUDIANT',
      active: true,
      failedAttempts: 3,
      lockedUntil: '2026-11-30T10:45:00',
      lastLoginAt: null,
    };
    await flush('/api/bookings/me', []);
    await flush('/api/incidents/me', []);
    await flush('/api/incidents?status=OUVERT', [
      incident({ priority: 'HAUTE', createdAt: '2026-11-30T08:00:00' }),
      incident({ id: 50, priority: 'HAUTE' }),
      incident({ id: 51 }),
    ]);
    await flush('/api/auth/users', [
      locked,
      { ...locked, id: 10, email: 'libre@usms.ac.ma', lockedUntil: null },
    ]);

    const tiles = element().querySelector('app-admin-tiles')!;
    expect(tiles.querySelector('.n')!.textContent).toBe('3');
    expect(tiles.textContent).toContain("dont 1 signalé aujourd'hui");
    expect(Array.from(tiles.querySelectorAll('.prio b')).map((b) => b.textContent)).toEqual([
      '2',
      '1',
      '0',
    ]);
    expect(tiles.textContent).toContain('m.bennani@usms.ac.ma');
    expect(tiles.textContent).toContain("JUSQU'À 10:45 · 3 ÉCHECS");
    expect(tiles.textContent).not.toContain('libre@usms.ac.ma');
    expect(element().querySelector('.dial')).toBeNull();

    await click('Déverrouiller');
    expect(text()).toContain('Déverrouiller ce compte ?');
    Array.from(element().querySelectorAll<HTMLButtonElement>('.d-acts button'))
      .find((b) => b.textContent?.trim() === 'Déverrouiller')!
      .click();
    await fixture.whenStable();
    http.expectOne('/api/auth/users/9/unlock').flush(null);
    await fixture.whenStable();
    await flush('/api/auth/users', []);
    expect(text()).toContain('Compte déverrouillé');
    expect(text()).toContain('Aucun compte verrouillé.');
  });
});
