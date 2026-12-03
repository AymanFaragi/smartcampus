import { Room } from './core/rooms';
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

/** Salle de test (A-204), à compléter selon le cas. */
export function room(overrides: Partial<Room> = {}): Room {
  return {
    id: 4,
    code: 'A-204',
    name: 'Labo informatique',
    building: 'A',
    floor: 2,
    capacity: 30,
    type: 'LABO',
    equipment: ['PROJECTEUR', 'ORDINATEURS'],
    active: true,
    openIncidents: 0,
    ...overrides,
  };
}
