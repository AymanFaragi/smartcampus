import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Room } from '../../../core/api/rooms';
import { room } from '../../../testing';
import { RoomForm } from './room-form';

describe('RoomForm', () => {
  let fixture: ComponentFixture<RoomForm>;
  let http: HttpTestingController;
  let saved: Room[];

  async function open(existing: Room | null = null, taken: Room[] = []): Promise<void> {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RoomForm);
    fixture.componentRef.setInput('room', existing);
    fixture.componentRef.setInput('taken', taken);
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

  function input(id: string): HTMLInputElement {
    return element().querySelector<HTMLInputElement>(`#${id}`)!;
  }

  function type(id: string, value: string): void {
    input(id).value = value;
    input(id).dispatchEvent(new Event('input'));
  }

  function click(label: string): void {
    const button = Array.from(element().querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === label || b.getAttribute('aria-label') === label,
    );
    button!.click();
  }

  async function fill(): Promise<void> {
    type('f-code', ' a-204 ');
    type('f-name', 'Labo informatique');
    click('Étage au-dessus');
    click('Étage au-dessus');
    type('f-cap', '30');
    click('Labo');
    click('Ordinateurs');
    await fixture.whenStable();
  }

  async function save(): Promise<void> {
    click('Enregistrer');
    await fixture.whenStable();
  }

  afterEach(() => http.verify());

  it('création : envoie la salle normalisée', async () => {
    await open();
    expect(text()).toContain('NOUVELLE SALLE');
    expect(text()).toContain('Ajouter une salle');
    await fill();
    expect(text()).toContain('Étage 2');
    expect(text()).toContain('1 / 4');
    await save();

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

  it('erreurs affichées seulement après « Enregistrer », sans appel', async () => {
    await open();
    expect(text()).not.toContain('Champ obligatoire');
    type('f-cap', '600');
    await save();
    expect(text()).toContain('Champ obligatoire');
    expect(text()).toContain('Capacité entre 1 et 500');
  });

  it('les boutons de capacité restent entre 1 et 500', async () => {
    await open();
    type('f-cap', '495');
    click('Ajouter 10 places');
    await fixture.whenStable();
    expect(input('f-cap').value).toBe('500');
    type('f-cap', '5');
    click('Retirer 10 places');
    await fixture.whenStable();
    expect(input('f-cap').value).toBe('1');
  });

  it('code déjà pris dans le catalogue : erreur avant tout appel', async () => {
    await open(null, [room()]);
    await fill();
    await save();
    expect(text()).toContain('Ce code existe déjà');
  });

  it('409 : « Ce code existe déjà » sous le code, effacé à la saisie', async () => {
    await open();
    await fill();
    await save();
    http
      .expectOne('/api/rooms')
      .flush({ detail: 'Ce code existe déjà' }, { status: 409, statusText: 'Conflit' });
    await fixture.whenStable();
    expect(text()).toContain('Ce code existe déjà');

    type('f-code', 'A-205');
    await fixture.whenStable();
    expect(text()).not.toContain('Ce code existe déjà');
  });

  it('400 : messages du serveur sous chaque champ', async () => {
    await open();
    await fill();
    await save();
    http.expectOne('/api/rooms').flush(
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
    await open(room(), [room()]);
    expect(text()).toContain('MODIFIER · A-204');
    expect(input('f-code').value).toBe('A-204');
    expect(
      Array.from(element().querySelectorAll('.ck')).map((box) => box.getAttribute('aria-checked')),
    ).toEqual(['true', 'false', 'true', 'false']);

    type('f-cap', '32');
    await save();
    const request = http.expectOne('/api/rooms/4');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body.capacity).toBe(32);
    request.flush(room({ capacity: 32 }));
  });
});
