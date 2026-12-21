import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { room } from '../../testing';
import { RoomDetail } from './room-detail';

describe('RoomDetail', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  async function open(url: string): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'salles/:id', component: RoomDetail }], withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create(url);
  }

  function element(): HTMLElement {
    return harness.routeNativeElement!;
  }

  function text(): string {
    return element().textContent ?? '';
  }

  afterEach(() => http.verify());

  it('affiche la salle, ses équipements et ses problèmes', async () => {
    await open('/salles/4');
    http.expectOne('/api/rooms/4').flush(room({ openIncidents: 1 }));
    await harness.fixture.whenStable();
    http.expectOne('/api/incidents/rooms/4').flush([
      {
        id: 3,
        roomId: 4,
        roomCode: 'A-204',
        category: 'EQUIPEMENT',
        description: 'Le projecteur ne s’allume plus',
        priority: 'NORMALE',
        status: 'EN_COURS',
        createdAt: '2026-12-07T09:00:00',
      },
    ]);
    await harness.fixture.whenStable();

    expect(element().querySelector('h1')?.textContent).toContain('Labo informatique');
    expect(text()).toContain('SALLES/A-204');
    expect(text()).toContain('Bâtiment A');
    expect(text()).toContain('30 places');
    expect(text()).toContain('BÂT. A · ÉT. 2');
    expect(text()).toContain('2/4 DISPONIBLES');
    expect(element().querySelectorAll('.eqc.no').length).toBe(2);
    expect(text()).toContain('Équipement');
    expect(text()).toContain('Le projecteur ne s’allume plus');
    expect(text()).toContain('EN COURS');
    expect(text()).toContain('7 DÉC');
    const links = Array.from(element().querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(links.some((href) => href?.startsWith('/reserver?salle=4&date='))).toBe(true);
    expect(links).toContain('/signalements/nouveau?salle=4');
  });

  it('signalements indisponibles : affiche seulement leur nombre', async () => {
    await open('/salles/4');
    http.expectOne('/api/rooms/4').flush(room({ openIncidents: 2 }));
    await harness.fixture.whenStable();
    http
      .expectOne('/api/incidents/rooms/4')
      .flush(null, { status: 503, statusText: 'Service Unavailable' });
    await harness.fixture.whenStable();

    expect(text()).toContain('2 signalements pour cette salle.');
  });

  it('salle désactivée : bandeau et réservation impossible', async () => {
    await open('/salles/4');
    http.expectOne('/api/rooms/4').flush(room({ active: false }));
    await harness.fixture.whenStable();

    expect(text()).toContain('Salle désactivée');
    expect(element().querySelector<HTMLButtonElement>('button.cta')!.disabled).toBe(true);
    expect(text()).toContain('Aucun problème signalé.');
  });

  it('404 : salle introuvable', async () => {
    await open('/salles/99');
    http
      .expectOne('/api/rooms/99')
      .flush(
        { status: 404, detail: 'Salle introuvable' },
        { status: 404, statusText: 'Introuvable' },
      );
    await harness.fixture.whenStable();
    expect(text()).toContain("Cette salle n'existe pas ou n'est plus disponible.");
    expect(text()).toContain('Retour aux salles');
  });

  it('identifiant invalide : pas d’appel, page introuvable', async () => {
    await open('/salles/abc');
    expect(text()).toContain("Cette salle n'existe pas ou n'est plus disponible.");
  });
});
