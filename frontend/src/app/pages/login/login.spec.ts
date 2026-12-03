import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { fakeToken } from '../../testing';
import { Login, safeReturnUrl } from './login';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let http: HttpTestingController;
  let router: Router;

  async function open(url = '/connexion'): Promise<void> {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: Login }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    fixture = TestBed.createComponent(Login);
    await fixture.whenStable();
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  async function submit(email: string, password: string): Promise<void> {
    const element = fixture.nativeElement as HTMLElement;
    const [emailInput, passwordInput] = Array.from(element.querySelectorAll('input'));
    emailInput.value = email;
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = password;
    passwordInput.dispatchEvent(new Event('input'));
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  async function reply(status: number, detail: string): Promise<void> {
    http.expectOne('/api/auth/login').flush({ status, detail }, { status, statusText: 'Erreur' });
    await fixture.whenStable();
  }

  afterEach(() => http.verify());

  it('champs vides : erreurs côté client, aucun appel', async () => {
    await open();
    await submit('', '');
    expect(text()).toContain('Adresse e-mail invalide');
    expect(text()).toContain('Le mot de passe est obligatoire');
  });

  it('succès : va à la page demandée', async () => {
    await open('/connexion?retour=%2Freserver');
    await submit('amina.bennani@usms.ac.ma', 'Secret123');
    http.expectOne('/api/auth/login').flush({
      token: fakeToken(),
      expiresIn: 3600,
      user: { id: 7, email: 'amina.bennani@usms.ac.ma', role: 'ETUDIANT' },
    });
    expect(router.navigateByUrl).toHaveBeenCalledWith('/reserver');
  });

  it('400 : message sous l’e-mail', async () => {
    await open();
    await submit('amina@gmail.com', 'Secret123');
    await reply(400, "Format d'e-mail invalide (domaine institutionnel requis)");
    expect(text()).toContain("Format d'e-mail invalide (domaine institutionnel requis)");
  });

  it('401 : identifiants incorrects', async () => {
    await open();
    await submit('amina.bennani@usms.ac.ma', 'mauvais');
    await reply(401, 'E-mail ou mot de passe incorrect');
    expect(text()).toContain('E-mail ou mot de passe incorrect');
  });

  it('423 : compte verrouillé, bouton désactivé', async () => {
    await open();
    await submit('amina.bennani@usms.ac.ma', 'mauvais');
    await reply(423, 'Compte temporairement verrouillé, réessayez plus tard');
    expect(text()).toContain('Compte temporairement verrouillé');
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'button[type=submit]',
    );
    expect(button?.disabled).toBe(true);
  });

  it('session expirée : message d’information', async () => {
    await open('/connexion?session=expiree');
    expect(text()).toContain('Votre session a expiré, reconnectez-vous.');
  });

  it('page de retour : seuls les chemins internes sont acceptés', () => {
    expect(safeReturnUrl('/salles/3')).toBe('/salles/3');
    expect(safeReturnUrl('https://exemple.com')).toBe('/tableau-de-bord');
    expect(safeReturnUrl('//exemple.com')).toBe('/tableau-de-bord');
    expect(safeReturnUrl(null)).toBe('/tableau-de-bord');
  });
});
