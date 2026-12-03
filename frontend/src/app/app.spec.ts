import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { App } from './app';
import { routes } from './app.routes';
import { fakeToken } from './testing';

describe('App', () => {
  async function navigate(url: string, token: string | null = null): Promise<HTMLElement> {
    localStorage.clear();
    if (token) {
      localStorage.setItem('smartcampus.token', token);
    }
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('affiche l’accueil à un visiteur', async () => {
    expect((await navigate('/')).textContent).toContain('réservez-la');
  });

  it('page inconnue : 404', async () => {
    expect((await navigate('/nulle-part')).textContent).toContain("Cette page n'existe pas.");
  });

  it('étudiant : pas de menu d’administration', async () => {
    const page = await navigate('/salles', fakeToken('ETUDIANT'));
    expect(page.textContent).toContain('Trouvez la bonne salle.');
    expect(page.textContent).not.toContain('Administration');
  });

  it('administrateur : menu d’administration visible', async () => {
    const page = await navigate('/tableau-de-bord', fakeToken('ADMIN'));
    expect(page.textContent).toContain('Administration');
  });

  it('étudiant sur une page d’administration : accès refusé', async () => {
    const page = await navigate('/admin/comptes', fakeToken('ETUDIANT'));
    expect(page.textContent).toContain("Cette page est réservée à l'administration.");
  });
});
