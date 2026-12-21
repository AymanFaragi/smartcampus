import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Occupancy } from '../../core/api/bookings';
import { Room } from '../../core/api/rooms';
import { fakeToken } from '../../testing';
import { BookRoom } from './book';

// Lundi 7 décembre 2026, 9 h
const NOW = new Date(2026, 11, 7, 9, 0);

function room(id: number, code: string, capacity: number, overrides: Partial<Room> = {}): Room {
  return {
    id,
    code,
    name: 'Salle de cours',
    building: code[0],
    floor: 1,
    capacity,
    type: 'SALLE_COURS',
    equipment: ['PROJECTEUR'],
    active: true,
    openIncidents: 0,
    ...overrides,
  };
}

const ROOMS = [
  room(1, 'A-101', 40),
  room(2, 'B-204', 30),
  room(3, 'C-105', 12, { type: 'SALLE_REUNION', openIncidents: 1 }),
];

// B-204 est prise de 10 h à 11 h le 8 décembre.
const OCCUPANCY: Occupancy[] = [
  { roomId: 2, roomCode: 'B-204', start: '10:00:00', end: '11:00:00' },
];

const SLOT = { date: '2026-12-08', debut: '10:00', fin: '12:00', capacite: '10' };

describe('BookRoom', () => {
  let fixture: ComponentFixture<BookRoom>;
  let http: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  async function open(query: Record<string, string> = {}): Promise<void> {
    localStorage.clear();
    localStorage.setItem('smartcampus.token', fakeToken('ETUDIANT'));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(BookRoom);
    for (const [key, value] of Object.entries(query)) {
      fixture.componentRef.setInput(key, value);
    }
    await fixture.whenStable();
  }

  async function load(occupancy: Occupancy[] = OCCUPANCY): Promise<void> {
    http
      .expectOne((r) => r.url === '/api/rooms')
      .flush({ items: ROOMS, total: 3, page: 0, size: 100, totalPages: 1 });
    http.expectOne((r) => r.url === '/api/bookings/occupancy').flush(occupancy);
    await fixture.whenStable();
  }

  function el(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function text(): string {
    return el().textContent ?? '';
  }

  function codes(): string[] {
    return Array.from(el().querySelectorAll('.r-code')).map((e) => e.textContent?.trim() ?? '');
  }

  function button(label: string): HTMLButtonElement {
    const found = Array.from(el().querySelectorAll('button')).find((b) =>
      b.textContent?.includes(label),
    );
    if (!found) {
      throw new Error(`Bouton introuvable : ${label}`);
    }
    return found;
  }

  async function click(target: HTMLElement): Promise<void> {
    target.click();
    await fixture.whenStable();
  }

  async function chooseB(code: string): Promise<void> {
    const row = Array.from(el().querySelectorAll('article.row')).find((r) =>
      r.textContent?.includes(code),
    );
    await click(row!.querySelector<HTMLButtonElement>('.choose')!);
  }

  async function write(purpose: string): Promise<void> {
    const area = el().querySelector<HTMLTextAreaElement>('textarea')!;
    area.value = purpose;
    area.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  it("montre directement les salles libres quand l'adresse donne un créneau", async () => {
    await open(SLOT);
    await load();

    expect(codes()).toEqual(['C-105', 'A-101']);
    expect(text()).toContain('2 salles libres');
    expect(text()).toContain('MAR 08/12');
    expect(text()).toContain('10:00–12:00');
  });

  it('réserve la salle choisie', async () => {
    await open(SLOT);
    await load();
    await chooseB('A-101');
    await write('  Révision en groupe — Réseaux ');
    await click(button('Confirmer la réservation'));

    const req = http.expectOne('/api/bookings');
    expect(req.request.body).toEqual({
      roomId: 1,
      date: '2026-12-08',
      start: '10:00',
      end: '12:00',
      attendees: 10,
      purpose: 'Révision en groupe — Réseaux',
    });
    req.flush({
      id: 9,
      roomId: 1,
      roomCode: 'A-101',
      attendees: 10,
      purpose: 'Révision en groupe — Réseaux',
    });
    await fixture.whenStable();
    http
      .expectOne((r) => r.url === '/api/bookings/occupancy')
      .flush([...OCCUPANCY, { roomId: 1, roomCode: 'A-101', start: '10:00:00', end: '12:00:00' }]);
    await fixture.whenStable();

    expect(text()).toContain('Réservation confirmée');
    expect(el().querySelector('a[href="/mes-reservations"]')).not.toBeNull();
    expect(codes()).toContain('A-101');
  });

  it("demande l'objet avant d'envoyer", async () => {
    await open(SLOT);
    await load();
    await chooseB('A-101');
    await click(button('Confirmer la réservation'));

    expect(text()).toContain("Indiquez l'objet de la réservation");
    http.expectNone('/api/bookings');
  });

  it('limite le nombre de personnes à la capacité de la salle', async () => {
    await open({ ...SLOT, capacite: '12' });
    await load();
    await chooseB('C-105');
    await click(el().querySelector<HTMLButtonElement>('[aria-label="Une personne de plus"]')!);

    expect(el().querySelector('.num b')?.textContent).toBe('12');
    expect(text()).toContain('Maximum 12 personnes pour cette salle');
  });

  it('signale une salle prise juste avant', async () => {
    await open(SLOT);
    await load();
    await chooseB('A-101');
    await write('TP Java');
    await click(button('Confirmer la réservation'));

    http
      .expectOne('/api/bookings')
      .flush({ detail: 'Créneau indisponible' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    http
      .expectOne((r) => r.url === '/api/bookings/occupancy')
      .flush([...OCCUPANCY, { roomId: 1, roomCode: 'A-101', start: '10:00:00', end: '12:00:00' }]);
    await fixture.whenStable();

    expect(text()).toContain('Salle déjà réservée sur ce créneau.');
    expect(text()).toContain('DÉJÀ PRISE');

    await click(button('Voir les autres salles libres'));
    expect(text()).toContain('Choisissez une salle dans la liste.');
  });

  it("montre la limite des réservations d'un étudiant", async () => {
    await open(SLOT);
    await load();
    await chooseB('A-101');
    await write('TP Java');
    await click(button('Confirmer la réservation'));

    http
      .expectOne('/api/bookings')
      .flush(
        { detail: 'Un étudiant ne peut pas avoir plus de 3 réservations à venir' },
        { status: 409, statusText: 'Conflict' },
      );
    await fixture.whenStable();

    expect(text()).toContain('Limite atteinte');
    expect(text()).toContain('3 SUR 3 RÉSERVATIONS À VENIR');
  });

  it("prévient quand la salle demandée n'est pas libre", async () => {
    await open({ ...SLOT, salle: '2' });
    await load();

    expect(codes()).not.toContain('B-204');
    expect(text()).toContain("B-204 n'est pas libre sur ce créneau.");
  });

  it('cherche un créneau depuis la première étape', async () => {
    await open();
    await load([]);

    expect(text()).toContain("Quand avez-vous besoin d'une salle ?");
    expect(text()).toContain('3 salles libres');

    await click(button('Voir les salles libres'));
    expect(codes()).toEqual(['C-105', 'B-204', 'A-101']);
  });

  it("garde l'étape 1 pour un créneau déjà passé", async () => {
    await open({ date: '2026-12-07', debut: '08:00', fin: '09:00' });
    await load([]);

    expect(text()).toContain("Quand avez-vous besoin d'une salle ?");
    expect(text()).toContain('Ce créneau est déjà passé');
  });

  it('propose de réessayer quand un service ne répond pas', async () => {
    await open(SLOT);
    http.expectOne((r) => r.url === '/api/rooms').flush(null, { status: 503, statusText: 'Down' });
    http.expectOne((r) => r.url === '/api/bookings/occupancy').flush(OCCUPANCY);
    await fixture.whenStable();

    expect(text()).toContain('Service momentanément indisponible');

    await click(button('Réessayer'));
    await load();
    expect(codes()).toEqual(['C-105', 'A-101']);
  });
});
