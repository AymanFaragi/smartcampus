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

  it('affiche la salle et ses équipements', async () => {
    await open('/salles/4');
    http.expectOne('/api/rooms/4').flush(room({ openIncidents: 1 }));
    await harness.fixture.whenStable();

    expect(element().querySelector('h1')?.textContent).toContain('Labo informatique');
    expect(text()).toContain('SALLES/A-204');
    expect(text()).toContain('BÂTIMENT A');
    expect(text()).toContain('30 PLACES');
    expect(text()).toContain('1 PROBLÈME');
    expect(element().querySelectorAll('.deq.no').length).toBe(2);
    const links = Array.from(element().querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(links).toContain('/reserver?salle=4');
    expect(links).toContain('/signalements/nouveau?salle=4');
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
