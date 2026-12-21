import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Incident } from '../../core/api/incidents';
import { RoomPage } from '../../core/api/rooms';
import { room } from '../../testing';
import { ReportIncident, roomIdFrom } from './report-incident';

const ROOMS = '/api/rooms?page=0&size=100';

function pageOf(): RoomPage {
  const items = [room(), room({ id: 9, code: 'B-102', name: 'Salle de cours' })];
  return { items, total: items.length, page: 0, size: 100, totalPages: 1 };
}

function created(overrides: Partial<Incident> = {}): Incident {
  return {
    id: 12,
    roomId: 4,
    roomCode: 'A-204',
    category: 'EQUIPEMENT',
    description: 'Le projecteur ne s’allume plus',
    priority: 'NORMALE',
    status: 'OUVERT',
    createdAt: '2026-12-07T09:00:00',
    ...overrides,
  };
}

describe('ReportIncident', () => {
  let fixture: ComponentFixture<ReportIncident>;
  let http: HttpTestingController;

  async function open(salle?: string): Promise<void> {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ReportIncident);
    if (salle !== undefined) {
      fixture.componentRef.setInput('salle', salle);
    }
    await fixture.whenStable();
    http.expectOne(ROOMS).flush(pageOf());
    await fixture.whenStable();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function text(): string {
    return element().textContent ?? '';
  }

  async function click(label: string): Promise<void> {
    const button = Array.from(element().querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === label,
    );
    button!.click();
    await fixture.whenStable();
  }

  async function describeProblem(value: string): Promise<void> {
    const area = element().querySelector('textarea')!;
    area.value = value;
    area.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function chooseRoom(id: string): Promise<void> {
    const select = element().querySelector('select')!;
    select.value = id;
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }

  afterEach(() => http?.verify());

  it('lit la salle passée dans l’adresse', () => {
    expect(roomIdFrom('12')).toBe(12);
    expect(roomIdFrom('abc')).toBeNull();
    expect(roomIdFrom('-3')).toBeNull();
    expect(roomIdFrom(undefined)).toBeNull();
  });

  it('présélectionne la salle venue de sa page', async () => {
    await open('4');
    expect(element().querySelector('select')!.value).toBe('4');
    expect(text()).toContain('Labo informatique');
  });

  it('refuse un envoi incomplet sans appeler le serveur', async () => {
    await open();
    await describeProblem('court');
    await click('Envoyer le signalement');

    expect(text()).toContain('Choisissez une salle');
    expect(text()).toContain('Choisissez une catégorie');
    expect(text()).toContain('10 caractères au moins');
  });

  it('envoie le signalement puis confirme avec son numéro', async () => {
    await open();
    await chooseRoom('9');
    await click('Propreté');
    await describeProblem('  Poubelles pleines depuis lundi  ');
    await click('Envoyer le signalement');

    const request = http.expectOne('/api/incidents');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      roomId: 9,
      category: 'PROPRETE',
      description: 'Poubelles pleines depuis lundi',
    });
    request.flush(created({ roomId: 9, roomCode: 'B-102', category: 'PROPRETE' }));
    await fixture.whenStable();

    expect(text()).toContain('Signalement #0012 envoyé.');
    expect(text()).toContain('B-102');
    expect(text()).toContain('Suivre mes signalements');
  });

  it('affiche le refus du serveur, ex. un doublon', async () => {
    await open('4');
    await click('Équipement');
    await describeProblem('Le projecteur ne s’allume plus');
    await click('Envoyer le signalement');

    http
      .expectOne('/api/incidents')
      .flush(
        { detail: 'Vous avez déjà signalé ce problème pour cette salle' },
        { status: 409, statusText: 'Conflict' },
      );
    await fixture.whenStable();

    expect(element().querySelector('[role=alert]')?.textContent).toContain(
      'Vous avez déjà signalé ce problème',
    );
  });
});
