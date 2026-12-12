import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Room, RoomPage } from '../../core/api/rooms';
import { room } from '../../testing';
import { ADMIN_PAGE_SIZE, AdminRooms } from './admin-rooms';

const LIST = `/api/rooms?includeInactive=true&page=0&size=${ADMIN_PAGE_SIZE}`;

function pageOf(items: Room[]): RoomPage {
  return { items, total: items.length, page: 0, size: ADMIN_PAGE_SIZE, totalPages: 1 };
}

describe('AdminRooms', () => {
  let fixture: ComponentFixture<AdminRooms>;
  let http: HttpTestingController;

  async function open(items: Room[]): Promise<void> {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminRooms);
    await fixture.whenStable();
    http.expectOne(LIST).flush(pageOf(items));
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

  afterEach(() => http.verify());

  function rowCodes(): string[] {
    return Array.from(element().querySelectorAll('.row .r-code')).map((c) => c.textContent!.trim());
  }

  it('liste les salles avec leur statut et les compteurs', async () => {
    await open([
      room(),
      room({ id: 5, code: 'A-102', active: false }),
      room({ id: 6, code: 'B-001', building: 'B', openIncidents: 2 }),
    ]);
    expect(text()).toContain('3 SALLES AFFICHÉES');
    expect(text()).toContain('2 ACTIVES · 1 DÉSACTIVÉE');
    expect(text()).toContain('1 AVEC PROBLÈME');
    expect(text()).toContain('BÂT. A · ÉTAGE 2');
    expect(text()).toContain('DÉSACTIVÉE');
    expect(text()).toContain('Réactiver');
  });

  it('filtre par statut, recherche et bâtiment sans nouvel appel', async () => {
    await open([
      room(),
      room({ id: 5, code: 'A-102', name: 'Salle de cours', active: false }),
      room({ id: 6, code: 'B-001', building: 'B' }),
    ]);

    await click('Désactivées');
    expect(rowCodes()).toEqual(['A-102']);

    await click('Toutes');
    const search = element().querySelector<HTMLInputElement>('input[type=search]')!;
    search.value = 'labo';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(rowCodes()).toEqual(['A-204', 'B-001']);

    element().querySelector<HTMLButtonElement>('.fb')!.click();
    await fixture.whenStable();
    Array.from(element().querySelectorAll<HTMLButtonElement>('.opt'))
      .find((o) => o.textContent!.includes('Bâtiment B'))!
      .click();
    await fixture.whenStable();
    expect(rowCodes()).toEqual(['B-001']);

    search.value = 'zzz';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(text()).toContain('Aucune salle ne correspond à ces filtres.');
  });

  it('désactiver demande confirmation, puis prévient', async () => {
    await open([room()]);

    await click('Désactiver');
    expect(text()).toContain('Désactiver A-204 ?');
    expect(text()).toContain('toutes ses réservations à venir seront annulées');

    const dialog = element().querySelector('[role=alertdialog]')!;
    dialog.querySelector<HTMLButtonElement>('.danger')!.click();
    await fixture.whenStable();

    const request = http.expectOne('/api/rooms/4/status');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ active: false });
    request.flush(room({ active: false }));
    await fixture.whenStable();

    http.expectOne(LIST).flush(pageOf([room({ active: false })]));
    await fixture.whenStable();
    expect(text()).toContain('Salle désactivée — les réservations concernées sont annulées.');
  });

  it('annuler la désactivation : aucun appel', async () => {
    await open([room()]);
    await click('Désactiver');
    await click('Annuler');
    expect(element().querySelector('[role=alertdialog]')).toBeNull();
  });

  it('réactiver se fait sans confirmation', async () => {
    await open([room({ active: false })]);
    await click('Réactiver');
    http.expectOne('/api/rooms/4/status').flush(room());
    await fixture.whenStable();
    http.expectOne(LIST).flush(pageOf([room()]));
    await fixture.whenStable();
    expect(text()).toContain('Salle réactivée · A-204');
  });

  it('charge toutes les pages du catalogue', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminRooms);
    await fixture.whenStable();
    http.expectOne(LIST).flush({ ...pageOf([room()]), total: 2, totalPages: 2 });
    http
      .expectOne(LIST.replace('page=0', 'page=1'))
      .flush({ ...pageOf([room({ id: 6, code: 'B-001' })]), page: 1, total: 2, totalPages: 2 });
    await fixture.whenStable();
    expect(rowCodes()).toEqual(['A-204', 'B-001']);
  });

  it('« Nouvelle salle » ouvre le tiroir', async () => {
    await open([]);
    await click('Nouvelle salle');
    expect(element().querySelector('app-room-form')).not.toBeNull();
    expect(text()).toContain('Ajouter une salle');
  });
});
