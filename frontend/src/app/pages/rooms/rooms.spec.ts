import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { Room, RoomPage } from '../../core/rooms';
import { room } from '../../testing';
import { PAGE_SIZE, Rooms } from './rooms';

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

  function element(): HTMLElement {
    return harness.routeNativeElement!;
  }

  function text(): string {
    return element().textContent ?? '';
  }

  afterEach(() => http.verify());

  it('chargement puis liste des salles', async () => {
    await open();
    expect(element().querySelector('[aria-busy=true]')).not.toBeNull();

    await reply(pageOf([room(), room({ id: 5, code: 'B-102', name: 'Salle de cours' })]));

    expect(element().querySelector('[aria-busy=true]')).toBeNull();
    expect(element().querySelectorAll('article.row').length).toBe(2);
    expect(text()).toContain('2 salles actives');
    expect(text()).toContain('A-204');
    expect(text()).toContain('BÂT. A · ÉTAGE 2 · LABO');
    const links = Array.from(element().querySelectorAll('a.book')).map((a) =>
      a.getAttribute('href'),
    );
    expect(links).toContain('/salles/4');
    expect(links).toContain('/reserver?salle=4');
  });

  it('badge quand la salle a des problèmes ouverts', async () => {
    await open();
    await reply(pageOf([room({ openIncidents: 2 })]));
    expect(text()).toContain('2 PROBLÈMES');
  });

  it('le « + » ouvre le détail avec les équipements absents barrés', async () => {
    await open();
    await reply(pageOf([room()]));

    const toggle = element().querySelector<HTMLButtonElement>('button.tg')!;
    toggle.click();
    await harness.fixture.whenStable();

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const absent = Array.from(element().querySelectorAll('.deq.no')).map((e) =>
      e.textContent?.trim(),
    );
    expect(absent).toEqual(['Tableau blanc', 'Visio']);
    expect(text()).toContain('Aucun problème signalé.');
  });

  it('aucune salle : message vide', async () => {
    await open();
    await reply(pageOf([]));
    expect(text()).toContain('Aucune salle ne correspond à ces critères.');
  });

  it('pagination : ?page=2 demande la page 1 au serveur', async () => {
    await open('/salles?page=2');
    await reply(pageOf([room()], 12, 1), 1);
    expect(text()).toContain('PAGE 2 / 2');
    expect(text()).toContain('11');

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
    http
      .expectOne(`/api/rooms?page=0&size=${PAGE_SIZE}`)
      .flush(null, { status: 503, statusText: 'Indisponible' });
    await harness.fixture.whenStable();
    expect(text()).toContain('Impossible de charger les salles');

    element().querySelector<HTMLButtonElement>('.empty button')!.click();
    await harness.fixture.whenStable();
    await reply(pageOf([room()]));
    expect(element().querySelectorAll('article.row').length).toBe(1);
  });
});
