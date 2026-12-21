import { HttpErrorResponse } from '@angular/common/http';

import { busyByRoom, outcomeOf, slotErrors, slotOf, startFrom } from './book-logic';

// Lundi 7 décembre 2026, 9 h 10
const NOW = new Date(2026, 11, 7, 9, 10);

function problem(status: number, detail = ''): HttpErrorResponse {
  return new HttpErrorResponse({ status, error: { detail } });
}

describe('book-logic', () => {
  it('convertit une heure en demi-heure de la grille', () => {
    expect(slotOf('08:00')).toBe(0);
    expect(slotOf('10:30:00')).toBe(5);
    expect(slotOf('20:00')).toBe(24);
    expect(slotOf('07:30')).toBeNull();
    expect(slotOf('10:15')).toBeNull();
    expect(slotOf(undefined)).toBeNull();
  });

  it("regroupe l'occupation par salle en demi-heures", () => {
    const busy = busyByRoom([
      { roomId: 1, roomCode: 'A-101', start: '10:00:00', end: '11:30:00' },
      { roomId: 1, roomCode: 'A-101', start: '14:00:00', end: '15:00:00' },
    ]);
    expect(busy.get(1)).toEqual([
      { start: 4, end: 7 },
      { start: 12, end: 14 },
    ]);
  });

  it('applique les règles du service de réservation', () => {
    expect(slotErrors(new Date(2026, 11, 8), 4, 8, NOW)).toEqual([]);
    expect(slotErrors(new Date(2026, 11, 13), 4, 8, NOW)).toContain(
      'Les réservations sont possibles du lundi au samedi',
    );
    expect(slotErrors(new Date(2026, 11, 7), 2, 4, NOW)).toContain('Ce créneau est déjà passé');
    expect(slotErrors(new Date(2027, 0, 12), 4, 8, NOW)).toContain(
      "Réservation possible au plus 30 jours à l'avance",
    );
    expect(slotErrors(new Date(2026, 11, 8), 4, 13, NOW)).toContain(
      'Durée entre 30 minutes et 4 heures',
    );
  });

  it("lit le créneau dans l'adresse", () => {
    const start = startFrom(
      { salle: '3', date: '2026-12-08', debut: '10:00', fin: '12:00', capacite: '20' },
      NOW,
    );
    expect(start).toEqual({
      day: new Date(2026, 11, 8),
      start: 4,
      end: 8,
      people: 20,
      room: 3,
      ready: true,
    });
  });

  it("propose la prochaine demi-heure libre sans créneau dans l'adresse", () => {
    const start = startFrom({}, NOW);
    expect(start.ready).toBe(false);
    expect(start.day).toEqual(new Date(2026, 11, 7));
    expect(start.start).toBe(3);
    expect(start.end).toBe(5);
    expect(start.people).toBe(1);
  });

  it("traduit les erreurs de l'API", () => {
    expect(outcomeOf(problem(409, 'Créneau indisponible'))).toEqual({ kind: 'taken' });
    expect(
      outcomeOf(problem(409, 'Un étudiant ne peut pas avoir plus de 3 réservations à venir')),
    ).toEqual({
      kind: 'limit',
    });
    expect(outcomeOf(problem(409, 'Salle désactivée'))).toEqual({ kind: 'gone' });
    expect(outcomeOf(problem(404, 'Salle introuvable'))).toEqual({ kind: 'gone' });
    expect(outcomeOf(problem(400, 'Le créneau est déjà passé'))).toEqual({
      kind: 'invalid',
      message: 'Le créneau est déjà passé',
    });
    expect(outcomeOf(problem(503))).toEqual({ kind: 'down' });
  });
});
