import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { fakeToken } from '../../testing';
import { authInterceptor } from './auth.interceptor';
import { ServiceStatus } from '../service-status';
import { Session } from './session';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let router: Router;
  const token = fakeToken();

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('smartcampus.token', token);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => backend.verify());

  it('ajoute le jeton aux appels de l’API', () => {
    http.get('/api/rooms').subscribe();
    expect(backend.expectOne('/api/rooms').request.headers.get('Authorization')).toBe(
      `Bearer ${token}`,
    );
  });

  it('n’envoie pas le jeton à la connexion ni hors de l’API', () => {
    http.post('/api/auth/login', {}).subscribe();
    http.get('/assets/config.json').subscribe();
    expect(backend.expectOne('/api/auth/login').request.headers.has('Authorization')).toBe(false);
    expect(backend.expectOne('/assets/config.json').request.headers.has('Authorization')).toBe(
      false,
    );
  });

  it('401 : vide la session et renvoie vers la connexion', () => {
    http.get('/api/auth/me').subscribe({ error: () => undefined });
    backend.expectOne('/api/auth/me').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(TestBed.inject(Session).isAuthenticated()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/connexion'], {
      queryParams: { session: 'expiree' },
    });
  });

  it('401 à la connexion : pas de redirection', () => {
    http.post('/api/auth/login', {}).subscribe({ error: () => undefined });
    backend.expectOne('/api/auth/login').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('503 : signale le service indisponible, puis le retire à la réponse suivante', () => {
    const status = TestBed.inject(ServiceStatus);

    http.get('/api/rooms').subscribe({ error: () => undefined });
    backend.expectOne('/api/rooms').flush(null, { status: 503, statusText: 'Service Unavailable' });
    expect(status.unavailable()).toBe(true);

    http.get('/api/rooms').subscribe();
    backend.expectOne('/api/rooms').flush([]);
    expect(status.unavailable()).toBe(false);
  });
});
