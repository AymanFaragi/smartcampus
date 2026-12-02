import { Role } from './core/session';

function base64Url(value: object): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** Jeton de test (signature factice : le front ne la vérifie pas). */
export function fakeToken(
  role: Role = 'ETUDIANT',
  expiresInSeconds = 3600,
  email = 'amina.bennani@usms.ac.ma',
): string {
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  return [
    base64Url({ alg: 'HS256' }),
    base64Url({ sub: '7', email, role, exp, jti: 'x' }),
    'signature',
  ].join('.');
}
