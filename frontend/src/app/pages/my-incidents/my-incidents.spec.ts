import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Incident } from '../../core/api/incidents';
import { MyIncidents, dayMonth } from './my-incidents';

function incident(id: number, overrides: Partial<Incident> = {}): Incident {
  return {
    id,
    roomId: 4,
    roomCode: 'A-204',
    category: 'EQUIPEMENT',
    description: 'Le projecteur ne s’allume plus',
    priority: 'NORMALE',
    status: 'OUVERT',
    createdAt: '2026-12-07T09:00:00',
    adminComment: null,
    resolvedAt: null,
    ...overrides,
  };
}

const LIST: Incident[] = [
  incident(3, { status: 'EN_COURS', roomCode: 'B-102', roomId: 9, category: 'PROPRETE' }),
  incident(2),
  incident(1, {
    status: 'RESOLU',
    adminComment: 'Lampe changée',
    resolvedAt: '2026-12-08T10:00:00',
  }),
];

describe('MyIncidents', () => {
  let fixture: ComponentFixture<MyIncidents>;
  let http: HttpTestingController;

  async function open(): Promise<void> {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MyIncidents);
    await fixture.whenStable();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function text(): string {
    return element().textContent ?? '';
  }

  function numbers(): string[] {
    return Array.from(element().querySelectorAll('.r-no')).map((n) => n.textContent!.trim());
  }

  async function click(label: string): Promise<void> {
    const button = Array.from(element().querySelectorAll('button')).find((b) =>
      b.textContent?.trim().startsWith(label),
    );
    button!.click();
    await fixture.whenStable();
  }

  afterEach(() => http?.verify());

  it('formate le jour du signalement', () => {
    expect(dayMonth('2026-12-07T09:00:00')).toBe('7 DÉC');
  });

  it('montre les signalements en cours puis les clos avec la réponse', async () => {
    await open();
    http.expectOne('/api/incidents/me').flush(LIST);
    await fixture.whenStable();

    expect(numbers()).toEqual(['#0003', '#0002']);
    expect(text()).toContain('EN COURS');
    expect(text()).toContain('Propreté');
    const links = Array.from(element().querySelectorAll('.r-rm')).map((a) =>
      a.getAttribute('href'),
    );
    expect(links).toEqual(['/salles/9', '/salles/4']);

    await click('CLOS');
    expect(numbers()).toEqual(['#0001']);
    expect(text()).toContain('RÉSOLU');
    expect(text()).toContain("RÉPONSE DE L'ADMINISTRATION");
    expect(text()).toContain('Lampe changée');
    expect(text()).toContain('CLOS LE 8 DÉC');
  });

  it('sans signalement : invite à en créer un', async () => {
    await open();
    http.expectOne('/api/incidents/me').flush([]);
    await fixture.whenStable();

    expect(text()).toContain('Aucun signalement en cours.');
    const links = Array.from(element().querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(links).toContain('/signalements/nouveau');
  });

  it('erreur : propose de réessayer', async () => {
    await open();
    http.expectOne('/api/incidents/me').flush(null, { status: 503, statusText: 'Unavailable' });
    await fixture.whenStable();
    expect(text()).toContain('Impossible de charger vos signalements.');

    await click('Réessayer');
    http.expectOne('/api/incidents/me').flush([]);
    await fixture.whenStable();
    expect(text()).toContain('Aucun signalement en cours.');
  });
});
