import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Account, SecurityEvent, SecurityEventPage } from '../../core/api/accounts';
import { AdminSecurity } from './admin-security';

const URL = '/api/auth/security-events';

function event(id: number, overrides: Partial<SecurityEvent> = {}): SecurityEvent {
  return {
    id,
    occurredAt: '2026-12-20T09:00:00Z',
    type: 'ECHEC_CONNEXION',
    email: 'user3@usms.ac.ma',
    ipAddress: '10.0.0.1',
    ...overrides,
  };
}

function page(items: SecurityEvent[], overrides: Partial<SecurityEventPage> = {}) {
  return { items, total: items.length, page: 0, size: 20, totalPages: 1, ...overrides };
}

const LOCKED: Account = {
  id: 3,
  email: 'user3@usms.ac.ma',
  role: 'ETUDIANT',
  active: true,
  failedAttempts: 3,
  lockedUntil: new Date(Date.now() + 600_000).toISOString(),
  lastLoginAt: null,
};

describe('AdminSecurity', () => {
  let fixture: ComponentFixture<AdminSecurity>;
  let http: HttpTestingController;

  async function open(result: SecurityEventPage, accounts: Account[] = []): Promise<void> {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminSecurity);
    await fixture.whenStable();
    http.expectOne(`${URL}?page=0`).flush(result);
    http.expectOne('/api/auth/users').flush(accounts);
    await fixture.whenStable();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function buttons(label: string, root: ParentNode = element()): HTMLButtonElement[] {
    return Array.from(root.querySelectorAll('button')).filter((b) =>
      b.textContent?.trim().startsWith(label),
    );
  }

  async function click(label: string, root: ParentNode = element()): Promise<void> {
    buttons(label, root)[0].click();
    await fixture.whenStable();
  }

  afterEach(() => http?.verify());

  it('affiche échecs et verrouillages dans l’ordre reçu', async () => {
    await open(page([event(9, { type: 'VERROUILLAGE' }), event(8, { ipAddress: null })]));
    const types = Array.from(element().querySelectorAll('.row .st')).map((s) => s.textContent);
    expect(types).toEqual(['VERROUILLAGE', 'ÉCHEC DE CONNEXION']);
    expect(element().textContent).toContain('10.0.0.1');
    expect(element().textContent).toContain('20 DÉC 2026 · ');
    expect(buttons('Déverrouiller')).toHaveLength(0);
  });

  it('déverrouille depuis le dernier verrouillage seulement', async () => {
    await open(page([event(9, { type: 'VERROUILLAGE' }), event(5, { type: 'VERROUILLAGE' })]), [
      LOCKED,
    ]);
    expect(buttons('Déverrouiller')).toHaveLength(1);
    await click('Déverrouiller');
    await click('Déverrouiller', element().querySelector('[role=alertdialog]')!);
    http.expectOne('/api/auth/users/3/unlock').flush(null);
    await fixture.whenStable();
    http.expectOne('/api/auth/users').flush([{ ...LOCKED, lockedUntil: null }]);
    await fixture.whenStable();
    expect(element().textContent).toContain('Compte déverrouillé · user3@usms.ac.ma');
    expect(buttons('Déverrouiller')).toHaveLength(0);
  });

  it('change de page et revient à la première quand on filtre', async () => {
    await open(page([event(9)], { total: 21, totalPages: 2 }));
    await click('Plus anciens');
    http.expectOne(`${URL}?page=1`).flush(page([event(1)], { total: 21, page: 1, totalPages: 2 }));
    await fixture.whenStable();
    expect(element().textContent).toContain('PAGE 2 / 2');

    await click('Verrouillages');
    http.expectOne(`${URL}?page=0&type=VERROUILLAGE`).flush(page([]));
    await fixture.whenStable();
    expect(element().textContent).toContain('Aucun événement de sécurité.');
  });

  it('recherche par e-mail et permet de réessayer après une erreur', async () => {
    await open(page([event(9)]));
    const input = element().querySelector<HTMLInputElement>('input[type=search]')!;
    input.value = ' user3 ';
    input.dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, 300));
    await fixture.whenStable();
    http.expectOne(`${URL}?page=0&email=user3`).flush(null, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    await click('Réessayer');
    http.expectOne(`${URL}?page=0&email=user3`).flush(page([event(9)]));
    await fixture.whenStable();
    expect(element().querySelectorAll('.row')).toHaveLength(1);
  });
});
