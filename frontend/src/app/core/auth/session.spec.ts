import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { fakeToken } from '../../testing';
import { Session, readClaims } from './session';

describe('readClaims', () => {
  it('lit les informations du jeton, accents compris', () => {
    const claims = readClaims(fakeToken('ADMIN', 60, 'hélène.idrissi@usms.ac.ma'));
    expect(claims?.role).toBe('ADMIN');
    expect(claims?.email).toBe('hélène.idrissi@usms.ac.ma');
  });

  it('rejette un jeton illisible', () => {
    expect(readClaims('pas-un-jeton')).toBeNull();
  });
});

describe('Session', () => {
  let http: HttpTestingController;

  function create(): Session {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(Session);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => http.verify());

  it('connexion : garde le jeton et expose l’utilisateur', () => {
    const session = create();
    const token = fakeToken('ENSEIGNANT');

    session.login('prof@usms.ac.ma', 'Secret123').subscribe();
    const request = http.expectOne('/api/auth/login');
    expect(request.request.body).toEqual({ email: 'prof@usms.ac.ma', password: 'Secret123' });
    request.flush({
      token,
      expiresIn: 3600,
      user: { id: 7, email: 'prof@usms.ac.ma', role: 'ENSEIGNANT' },
    });

    expect(session.isAuthenticated()).toBe(true);
    expect(session.hasRole('ENSEIGNANT')).toBe(true);
    expect(session.currentToken()).toBe(token);
    expect(localStorage.getItem('smartcampus.token')).toBe(token);
  });

  it('un jeton expiré enregistré est ignoré au démarrage', () => {
    localStorage.setItem('smartcampus.token', fakeToken('ETUDIANT', -10));
    const session = create();

    expect(session.isAuthenticated()).toBe(false);
    expect(session.user()).toBeNull();
    expect(localStorage.getItem('smartcampus.token')).toBeNull();
  });

  it('déconnexion : appelle le serveur puis vide la session', () => {
    localStorage.setItem('smartcampus.token', fakeToken());
    const session = create();

    session.logout().subscribe();
    http
      .expectOne({ method: 'POST', url: '/api/auth/logout' })
      .flush(null, { status: 204, statusText: 'No Content' });

    expect(session.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('smartcampus.token')).toBeNull();
  });

  it('déconnexion : la session est vidée même si le serveur ne répond pas', () => {
    localStorage.setItem('smartcampus.token', fakeToken());
    const session = create();

    session.logout().subscribe({ error: () => undefined });
    http
      .expectOne('/api/auth/logout')
      .flush(null, { status: 503, statusText: 'Service Unavailable' });

    expect(session.isAuthenticated()).toBe(false);
  });
});
