import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Room, RoomPage } from '../../core/rooms';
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

  it('liste les salles avec leur statut', async () => {
    await open([room(), room({ id: 5, code: 'A-102', active: false })]);
    expect(text()).toContain('2 SALLES');
    expect(text()).toContain('ACTIVE');
    expect(text()).toContain('DÉSACTIVÉE');
    expect(text()).toContain('Réactiver');
  });

  it('filtre par statut', async () => {
    await open([room()]);
    const status = element().querySelectorAll('select')[2];
    status.value = 'inactive';
    status.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    http.expectOne(`${LIST}&active=false`).flush(pageOf([]));
    await fixture.whenStable();
    expect(text()).toContain('Aucune salle ne correspond à ces critères.');
  });

  it('désactiver demande confirmation, puis prévient', async () => {
    await open([room()]);

    await click('Désactiver');
    expect(text()).toContain('Désactiver la salle A-204 ?');
    expect(text()).toContain('réservations à venir seront annulées');

    const dialog = element().querySelector('[role=alertdialog]')!;
    dialog.querySelector<HTMLButtonElement>('.cta')!.click();
    await fixture.whenStable();

    const request = http.expectOne('/api/rooms/4/status');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ active: false });
    request.flush(room({ active: false }));
    await fixture.whenStable();

    http.expectOne(LIST).flush(pageOf([room({ active: false })]));
    await fixture.whenStable();
    expect(text()).toContain('Salle A-204 désactivée');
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
    expect(text()).toContain('Salle A-204 réactivée');
  });

  it('« Nouvelle salle » ouvre le panneau', async () => {
    await open([]);
    await click('Nouvelle salle');
    expect(element().querySelector('app-room-form')).not.toBeNull();
    expect(text()).toContain('Créer une salle');
  });
});
