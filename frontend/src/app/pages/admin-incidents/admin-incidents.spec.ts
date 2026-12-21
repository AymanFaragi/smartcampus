import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Incident } from '../../core/api/incidents';
import { AdminIncidents, triage } from './admin-incidents';

function incident(id: number, overrides: Partial<Incident> = {}): Incident {
  return {
    id,
    roomId: 4,
    roomCode: 'A-204',
    category: 'EQUIPEMENT',
    description: 'Le projecteur ne s’allume plus',
    priority: 'NORMALE',
    status: 'OUVERT',
    createdAt: `2026-12-0${id}T09:00:00`,
    adminComment: null,
    resolvedAt: null,
    reporterEmail: `user${id}@usms.ac.ma`,
    ...overrides,
  };
}

const LIST: Incident[] = [
  incident(1),
  incident(2, { priority: 'HAUTE', roomCode: 'B-102', status: 'EN_COURS' }),
  incident(3, { priority: 'BASSE', category: 'PROPRETE' }),
  incident(4, { status: 'RESOLU', resolvedAt: '2026-12-05T10:00:00', adminComment: 'Réparé' }),
];

describe('AdminIncidents', () => {
  let fixture: ComponentFixture<AdminIncidents>;
  let http: HttpTestingController;

  async function open(list: Incident[] = LIST): Promise<void> {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminIncidents);
    await fixture.whenStable();
    http.expectOne('/api/incidents').flush(list);
    await fixture.whenStable();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function text(): string {
    return element().textContent ?? '';
  }

  function numbers(): string[] {
    return Array.from(element().querySelectorAll('.row .r-no b')).map((b) => b.textContent!.trim());
  }

  async function click(label: string, root: ParentNode = element()): Promise<void> {
    const button = Array.from(root.querySelectorAll('button')).find(
      (b) => b.textContent?.trim().startsWith(label) || b.getAttribute('aria-label') === label,
    );
    button!.click();
    await fixture.whenStable();
  }

  function dialog(): HTMLElement {
    return element().querySelector('[role=dialog]')!;
  }

  afterEach(() => http?.verify());

  it('trie : actifs par priorité puis les plus anciens, clos à la fin', () => {
    expect(triage(LIST).map((i) => i.id)).toEqual([2, 1, 3, 4]);
  });

  it('montre d’abord les signalements à traiter, avec l’auteur', async () => {
    await open();
    expect(numbers()).toEqual(['#0002', '#0001', '#0003']);
    expect(text()).toContain('3 À TRAITER');
    expect(text()).toContain('1 PRIORITÉ HAUTE');
    expect(text()).toContain('PAR user2@usms.ac.ma');

    await click('Clos');
    expect(numbers()).toEqual(['#0004']);
    expect(text()).toContain('CLOS LE 5 DÉC');
    expect(text()).toContain('Réparé');
  });

  it('recherche par salle', async () => {
    await open();
    const search = element().querySelector<HTMLInputElement>('input[type=search]')!;
    search.value = 'b-102';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(numbers()).toEqual(['#0002']);
  });

  it('prend en charge un signalement ouvert en un clic', async () => {
    await open();
    await click('Prendre en charge #0001');

    const request = http.expectOne('/api/incidents/1');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ status: 'EN_COURS' });
    request.flush(incident(1, { status: 'EN_COURS' }));
    await fixture.whenStable();

    expect(text()).toContain('Signalement #0001 pris en charge');
    http.expectOne('/api/incidents').flush(LIST);
  });

  it('rejeter exige une raison, puis envoie décision, priorité et réponse', async () => {
    await open();
    await click('Traiter #0001');
    expect(dialog().textContent).toContain('user1@usms.ac.ma');

    await click('Rejeté', dialog());
    await click('Enregistrer', dialog());
    expect(dialog().textContent).toContain('Indiquez la raison du rejet');

    await click('Haute', dialog());
    const area = dialog().querySelector('textarea')!;
    area.value = '  Projecteur testé, il fonctionne  ';
    area.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    await click('Enregistrer', dialog());

    const request = http.expectOne('/api/incidents/1');
    expect(request.request.body).toEqual({
      status: 'REJETE',
      priority: 'HAUTE',
      comment: 'Projecteur testé, il fonctionne',
    });
    request.flush(incident(1, { status: 'REJETE' }));
    await fixture.whenStable();

    expect(element().querySelector('[role=dialog]')).toBeNull();
    expect(text()).toContain('Signalement #0001 rejeté');
    http.expectOne('/api/incidents').flush(LIST);
  });

  it('affiche le refus du serveur dans la fenêtre', async () => {
    await open();
    await click('Traiter #0002');
    await click('Enregistrer', dialog());

    http
      .expectOne('/api/incidents/2')
      .flush({ detail: 'Signalement déjà clos' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();

    expect(dialog().textContent).toContain('Signalement déjà clos');
  });
});
