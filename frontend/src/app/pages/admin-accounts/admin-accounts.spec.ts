import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Account } from '../../core/api/accounts';
import { Session } from '../../core/auth/session';
import { generatePassword, isStrong } from './account-form/account-form';
import { AdminAccounts } from './admin-accounts';

function account(id: number, overrides: Partial<Account> = {}): Account {
  return {
    id,
    email: `user${id}@usms.ac.ma`,
    role: 'ETUDIANT',
    active: true,
    failedAttempts: 0,
    lockedUntil: null,
    lastLoginAt: null,
    ...overrides,
  };
}

const LIST: Account[] = [
  account(1, { email: 'admin@usms.ac.ma', role: 'ADMIN' }),
  account(2),
  account(3, { failedAttempts: 3, lockedUntil: new Date(Date.now() + 600_000).toISOString() }),
  account(4, { active: false, role: 'ENSEIGNANT' }),
];

describe('AdminAccounts', () => {
  let fixture: ComponentFixture<AdminAccounts>;
  let http: HttpTestingController;

  async function open(): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: Session,
          useValue: { user: signal({ id: 1, email: 'admin@usms.ac.ma', role: 'ADMIN' }) },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminAccounts);
    await fixture.whenStable();
    await flushList();
  }

  async function flushList(): Promise<void> {
    http.expectOne('/api/auth/users').flush(LIST);
    await fixture.whenStable();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function text(): string {
    return element().textContent ?? '';
  }

  function emails(): string[] {
    return Array.from(element().querySelectorAll('.row .em')).map(
      (e) => e.textContent!.trim().split(/\s/)[0],
    );
  }

  function button(label: string, root: ParentNode = element()): HTMLButtonElement {
    return Array.from(root.querySelectorAll('button')).find(
      (b) => b.textContent?.trim().startsWith(label) || b.getAttribute('aria-label') === label,
    )!;
  }

  async function click(label: string, root: ParentNode = element()): Promise<void> {
    button(label, root).click();
    await fixture.whenStable();
  }

  async function type(selector: string, value: string): Promise<void> {
    const input = element().querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  function dialog(): HTMLElement {
    return element().querySelector('[role=alertdialog]')!;
  }

  afterEach(() => http?.verify());

  it('affiche les comptes et filtre par statut, rôle et e-mail', async () => {
    await open();
    expect(emails()).toHaveLength(4);
    expect(text()).toContain("VERROUILLÉJUSQU'À");

    await click('Désactivés');
    expect(emails()).toEqual(['user4@usms.ac.ma']);
    await click('Tous 4');
    await click('Admins');
    expect(emails()).toEqual(['admin@usms.ac.ma']);
    await click('Tous les rôles');
    await type('input[type=search]', 'USER3');
    expect(emails()).toEqual(['user3@usms.ac.ma']);
  });

  it('interdit de désactiver son propre compte', async () => {
    await open();
    expect(button('Désactiver admin@usms.ac.ma').disabled).toBe(true);
    expect(button('Désactiver user2@usms.ac.ma').disabled).toBe(false);
  });

  it('désactive après confirmation', async () => {
    await open();
    await click('Désactiver user2@usms.ac.ma');
    expect(dialog().textContent).toContain('ne pourra plus se connecter');
    await click('Désactiver', dialog());

    const request = http.expectOne('/api/auth/users/2/status');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ active: false });
    request.flush(account(2, { active: false }));
    await fixture.whenStable();
    await flushList();
    expect(text()).toContain('Compte désactivé · user2@usms.ac.ma');
  });

  it('garde la fenêtre ouverte si l’action est refusée', async () => {
    await open();
    await click('Désactiver user2@usms.ac.ma');
    await click('Désactiver', dialog());
    http
      .expectOne('/api/auth/users/2/status')
      .flush({ detail: 'Compte introuvable' }, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();
    expect(dialog().textContent).toContain('Compte introuvable');
  });

  it('réactive et déverrouille', async () => {
    await open();
    await click('Réactiver user4@usms.ac.ma');
    const status = http.expectOne('/api/auth/users/4/status');
    expect(status.request.body).toEqual({ active: true });
    status.flush(account(4));
    await fixture.whenStable();
    await flushList();

    await click('Déverrouiller user3@usms.ac.ma');
    await click('Déverrouiller', dialog());
    http.expectOne('/api/auth/users/3/unlock').flush(null);
    await fixture.whenStable();
    await flushList();
    expect(text()).toContain('Compte déverrouillé · user3@usms.ac.ma');
  });

  it('crée un compte après validation', async () => {
    await open();
    await click('Nouveau compte');
    await type('#f-email', 'nouveau@gmail.com');
    await type('#f-password', 'faible');
    await click('Créer');
    expect(text()).toContain("L'adresse doit se terminer par @usms.ac.ma");
    expect(text()).toContain('8 à 72 caractères');

    await type('#f-email', 'nouveau@usms.ac.ma');
    await type('#f-password', 'Secret123');
    await click('ENSEIGNANT');
    expect(element().querySelector<HTMLInputElement>('#f-password')!.type).toBe('password');
    await click('Créer');

    const request = http.expectOne('/api/auth/users');
    expect(request.request.body).toEqual({
      email: 'nouveau@usms.ac.ma',
      password: 'Secret123',
      role: 'ENSEIGNANT',
    });
    request.flush(account(5, { email: 'nouveau@usms.ac.ma' }));
    await fixture.whenStable();
    await flushList();
    expect(element().querySelector('app-account-form')).toBeNull();
    expect(text()).toContain('Compte créé · nouveau@usms.ac.ma');
  });

  it('signale une adresse déjà prise', async () => {
    await open();
    await click('Nouveau compte');
    await type('#f-email', 'user2@usms.ac.ma');
    await click('Générer');
    await click('Créer');
    http
      .expectOne('/api/auth/users')
      .flush({ detail: 'Ce compte existe déjà' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    expect(text()).toContain('Ce compte existe déjà');
  });

  it('génère des mots de passe valides', () => {
    const passwords = Array.from({ length: 50 }, generatePassword);
    expect(passwords.every(isStrong)).toBe(true);
    expect(new Set(passwords).size).toBe(50);
  });
});
