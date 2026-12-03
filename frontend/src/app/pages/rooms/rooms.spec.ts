import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { Room, RoomPage } from '../../core/rooms';
import { room } from '../../testing';
import { CATALOGUE_SIZE, PAGE_SIZE, Rooms, paramsFromSearch, searchFromParams } from './rooms';

function pageOf(items: Room[], total = items.length, page = 0): RoomPage {
  return { items, total, page, size: PAGE_SIZE, totalPages: Math.ceil(total / PAGE_SIZE) };
}

describe('Rooms', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  async function open(url = '/salles'): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'salles', component: Rooms }], withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create(url);
  }

  async function reply(body: RoomPage, page = 0): Promise<void> {
    http.expectOne(`/api/rooms?page=${page}&size=${PAGE_SIZE}`).flush(body);
    await harness.fixture.whenStable();
  }

  /** Catalogue complet, chargé une fois pour les compteurs de l'en-tête et du menu « Bâtiment ». */
  async function catalogue(items: Room[] = []): Promise<void> {
    http.expectOne(`/api/rooms?page=0&size=${CATALOGUE_SIZE}`).flush(pageOf(items));
    await harness.fixture.whenStable();
  }

  function element(): HTMLElement {
    return harness.routeNativeElement!;
  }

  function text(): string {
    return element().textContent ?? '';
  }

  afterEach(() => http.verify());

  it('chargement puis grille des salles', async () => {
    await open();
    expect(element().querySelector('[aria-busy=true]')).not.toBeNull();

    await catalogue([
      room(),
      room({ id: 5, code: 'B-102', building: 'B' }),
      room({ id: 6, code: 'AMPHI-1', building: 'AMPHI', type: 'AMPHI' }),
    ]);
    await reply(pageOf([room(), room({ id: 5, code: 'B-102', name: 'Salle de cours' })]));

    expect(element().querySelector('[aria-busy=true]')).toBeNull();
    expect(element().querySelectorAll('app-room-card').length).toBe(2);
    expect(text()).toContain('3 salles actives');
    expect(text()).toContain('2 bâtiments et 1 amphithéâtre');
    expect(text()).toContain('BÂT. A · ÉT. 2');
    expect(text()).toContain('2 SALLES');
    const links = Array.from(element().querySelectorAll('.r-actions a')).map((a) =>
      a.getAttribute('href'),
    );
    expect(links).toContain('/salles/4');
    expect(links).toContain('/reserver?salle=4');
  });

  it('équipements absents marqués sur la carte', async () => {
    await open();
    await catalogue();
    await reply(pageOf([room()]));
    const absent = Array.from(element().querySelectorAll('.eqi.no')).map((e) =>
      e.getAttribute('aria-label'),
    );
    expect(absent).toEqual(['Tableau blanc : non', 'Visioconférence : non']);
  });

  it('badge quand la salle a des problèmes ouverts', async () => {
    await open();
    await catalogue();
    await reply(pageOf([room({ openIncidents: 2 })]));
    expect(text()).toContain('2 PROBLÈMES');
  });

  it('vue liste : le « + » ouvre le détail avec les équipements absents barrés', async () => {
    await open('/salles?vue=liste');
    await catalogue();
    await reply(pageOf([room()]));
    expect(element().querySelectorAll('app-room-row').length).toBe(1);
    expect(text()).toContain('01');

    const toggle = element().querySelector<HTMLButtonElement>('button.tg')!;
    toggle.click();
    await harness.fixture.whenStable();

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const absent = Array.from(element().querySelectorAll('.deq.no')).map((e) =>
      e.textContent?.trim(),
    );
    expect(absent).toEqual(['Tableau blanc', 'Visioconférence']);
    expect(text()).toContain('Aucun problème signalé.');
  });

  it('bascule grille → liste sans nouvelle recherche', async () => {
    await open();
    await catalogue();
    await reply(pageOf([room()]));

    Array.from(element().querySelectorAll<HTMLButtonElement>('.seg button'))
      .find((b) => b.textContent?.includes('Liste'))!
      .click();
    await harness.fixture.whenStable();
    expect(element().querySelector('app-room-row')).not.toBeNull();
    expect(element().querySelector('app-room-card')).toBeNull();
  });

  it('aucune salle : message vide', async () => {
    await open();
    await catalogue();
    await reply(pageOf([]));
    expect(text()).toContain('Aucune salle ne correspond à ces critères.');
  });

  it('pagination : ?page=2 demande la page 1 au serveur', async () => {
    await open('/salles?page=2');
    await catalogue();
    await reply(pageOf([room()], 12, 1), 1);
    expect(text()).toContain('PAGE 2 / 2');

    const [previous, next] = Array.from(
      element().querySelectorAll<HTMLButtonElement>('.pager button'),
    );
    expect(next.disabled).toBe(true);
    previous.click();
    await harness.fixture.whenStable();
    await reply(pageOf([room()], 12));
    expect(text()).toContain('PAGE 1 / 2');
  });

  it('erreur serveur : bouton pour réessayer', async () => {
    await open();
    await catalogue();
    http
      .expectOne(`/api/rooms?page=0&size=${PAGE_SIZE}`)
      .flush(null, { status: 503, statusText: 'Indisponible' });
    await harness.fixture.whenStable();
    expect(text()).toContain('Impossible de charger les salles');

    element().querySelector<HTMLButtonElement>('.empty button')!.click();
    await harness.fixture.whenStable();
    await reply(pageOf([room()]));
    expect(element().querySelectorAll('app-room-card').length).toBe(1);
  });

  it('filtres de l’URL envoyés au serveur, avec leurs puces', async () => {
    await open('/salles?batiment=a&capacite=40&equipements=VISIO,PROJECTEUR&sansProbleme=oui');
    await catalogue();
    http
      .expectOne(
        (request) =>
          request.url === '/api/rooms' &&
          request.params.get('building') === 'A' &&
          request.params.get('minCapacity') === '40' &&
          request.params.getAll('equipment')?.join() === 'PROJECTEUR,VISIO' &&
          request.params.get('withoutProblems') === 'true' &&
          !request.params.has('type'),
      )
      .flush(pageOf([]));
    await harness.fixture.whenStable();

    const chips = Array.from(element().querySelectorAll('.chip')).map((chip) =>
      chip.textContent?.trim(),
    );
    expect(chips).toEqual([
      'Bâtiment A',
      '40 places min.',
      'Projecteur',
      'Visioconférence',
      'Sans problème signalé',
    ]);
    expect(text()).toContain('Aucune salle ne correspond à ces critères.');
  });

  it('effacer les filtres : nouvelle recherche sans critère', async () => {
    await open('/salles?type=LABO&page=2');
    await catalogue();
    http.expectOne((request) => request.params.get('type') === 'LABO').flush(pageOf([]));
    await harness.fixture.whenStable();

    element().querySelector<HTMLButtonElement>('.clear')!.click();
    await harness.fixture.whenStable();

    await reply(pageOf([room()]));
    expect(element().querySelectorAll('.chip').length).toBe(0);
  });

  it('paramètres d’URL invalides ignorés', () => {
    expect(
      searchFromParams({
        batiment: 'Z',
        type: 'piscine',
        capacite: '9000',
        equipements: 'VISIO,LASER',
        sansProbleme: 'peut-être',
      }),
    ).toEqual({
      building: null,
      type: null,
      minCapacity: 300,
      equipment: ['VISIO'],
      withoutProblems: false,
    });
  });

  it('aller-retour recherche ↔ URL', () => {
    const search = searchFromParams({ batiment: 'AMPHI', type: 'amphi', equipements: 'VISIO' });
    expect(searchFromParams(paramsFromSearch(search) as never)).toEqual(search);
  });
});
