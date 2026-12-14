import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { Theme } from '../../core/theme';
import { fakeToken } from '../../testing';
import { Profile } from './profile';

describe('Profile', () => {
  let fixture: ComponentFixture<Profile>;
  let http: HttpTestingController;

  async function open(): Promise<void> {
    localStorage.setItem('smartcampus.token', fakeToken('ADMIN', 3600, 'admin@usms.ac.ma'));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Profile);
    await fixture.whenStable();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('identité, dernière connexion et rôle', async () => {
    await open();
    http.expectOne('/api/auth/me').flush({
      id: 1,
      email: 'admin@usms.ac.ma',
      role: 'ADMIN',
      lastLoginAt: '2026-12-02T08:05:00',
    });
    await fixture.whenStable();

    expect(text()).toContain('admin@usms.ac.ma');
    expect(text()).toContain('ADMIN');
    expect(text()).toContain('mercredi 2 décembre · 08:05');
    expect(text()).toContain('SESSION EXPIRE À');
  });

  it('préférence de thème : système', async () => {
    await open();
    http.expectOne('/api/auth/me').flush(null, { status: 503, statusText: 'Indisponible' });
    await fixture.whenStable();

    const system = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.seg button'),
    ).find((b) => b.textContent?.trim() === 'Système')!;
    system.click();
    await fixture.whenStable();
    expect(TestBed.inject(Theme).preference()).toBe('systeme');
    expect(localStorage.getItem('smartcampus.theme')).toBe('systeme');
    expect(system.getAttribute('aria-checked')).toBe('true');
  });

  it('se déconnecter révoque la session et renvoie à la connexion', async () => {
    await open();
    http
      .expectOne('/api/auth/me')
      .flush({ id: 1, email: 'admin@usms.ac.ma', role: 'ADMIN', lastLoginAt: null });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.out')!.click();
    http.expectOne('/api/auth/logout').flush(null);
    expect(navigate).toHaveBeenCalledWith(['/connexion']);
    expect(localStorage.getItem('smartcampus.token')).toBeNull();
  });
});
