import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Room } from '../../core/rooms';
import { room } from '../../testing';
import { RoomForm } from './room-form';

describe('RoomForm', () => {
  let fixture: ComponentFixture<RoomForm>;
  let http: HttpTestingController;
  let saved: Room[];

  async function open(existing: Room | null = null): Promise<void> {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RoomForm);
    fixture.componentRef.setInput('room', existing);
    saved = [];
    fixture.componentInstance.saved.subscribe((result) => saved.push(result));
    await fixture.whenStable();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function text(): string {
    return element().textContent ?? '';
  }

  function type(name: string, value: string): void {
    const input = element().querySelector<HTMLInputElement>(`[formcontrolname=${name}]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function fill(): Promise<void> {
    type('code', ' a-204 ');
    type('name', 'Labo informatique');
    type('building', 'a');
    type('floor', '2');
    type('capacity', '30');
    const select = element().querySelector('select')!;
    select.value = 'LABO';
    select.dispatchEvent(new Event('change'));
    element().querySelectorAll<HTMLInputElement>('input[type=checkbox]')[2].click();
    await fixture.whenStable();
  }

  async function submit(): Promise<void> {
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  afterEach(() => http.verify());

  it('création : envoie la salle normalisée', async () => {
    await open();
    await fill();
    await submit();

    const request = http.expectOne('/api/rooms');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      code: 'A-204',
      name: 'Labo informatique',
      building: 'A',
      floor: 2,
      capacity: 30,
      type: 'LABO',
      equipment: ['ORDINATEURS'],
    });
    request.flush(room());
    expect(saved.map((r) => r.code)).toEqual(['A-204']);
  });

  it('capacité hors limites : erreur, aucun appel', async () => {
    await open();
    await fill();
    type('capacity', '600');
    await submit();
    expect(text()).toContain('Capacité entre 1 et 500');
  });

  it('409 : « Ce code existe déjà » sous le code', async () => {
    await open();
    await fill();
    await submit();
    http
      .expectOne('/api/rooms')
      .flush({ detail: 'Ce code existe déjà' }, { status: 409, statusText: 'Conflit' });
    await fixture.whenStable();
    expect(text()).toContain('Ce code existe déjà');

    type('code', 'A-205');
    await fixture.whenStable();
    expect(text()).not.toContain('Ce code existe déjà');
  });

  it('400 : messages du serveur sous chaque champ', async () => {
    await open();
    await fill();
    await submit();
    http
      .expectOne('/api/rooms')
      .flush(
        {
          detail: 'Certains champs sont invalides',
          errors: { name: 'Le nom fait au plus 100 caractères' },
        },
        { status: 400, statusText: 'Requête invalide' },
      );
    await fixture.whenStable();
    expect(text()).toContain('Le nom fait au plus 100 caractères');
  });

  it('modification : champs préremplis, PUT sur la salle', async () => {
    await open(room());
    expect(element().querySelector<HTMLInputElement>('[formcontrolname=code]')!.value).toBe(
      'A-204',
    );
    expect(
      Array.from(element().querySelectorAll<HTMLInputElement>('input[type=checkbox]')).map(
        (box) => box.checked,
      ),
    ).toEqual([true, false, true, false]);

    type('capacity', '32');
    await submit();
    const request = http.expectOne('/api/rooms/4');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body.capacity).toBe(32);
    request.flush(room({ capacity: 32 }));
  });
});
