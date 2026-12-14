import { Booking } from '../core/api/bookings';
import { durationLabel, longDate, mondayOf, relativeDay, upcoming } from './dates';

function booking(overrides: Partial<Booking>): Booking {
  return {
    id: 1,
    roomId: 4,
    roomCode: 'A-204',
    userEmail: 'amina.bennani@usms.ac.ma',
    date: '2026-12-02',
    start: '10:00',
    end: '12:00',
    attendees: 25,
    purpose: 'Révision',
    status: 'CONFIRMED',
    cancellationReason: null,
    createdAt: '2026-11-25T10:00:00',
    cancelledAt: null,
    ...overrides,
  };
}

describe('dates du tableau de bord', () => {
  it('lundi de la semaine ; le dimanche, celui de la suivante', () => {
    expect(mondayOf(new Date(2026, 11, 3)).getDate()).toBe(30);
    expect(mondayOf(new Date(2026, 11, 6))).toEqual(new Date(2026, 11, 7));
  });

  it('durées lisibles', () => {
    expect(durationLabel(30)).toBe('30 min');
    expect(durationLabel(60)).toBe('1 h');
    expect(durationLabel(90)).toBe('1 h 30');
  });

  it('jour relatif et date longue', () => {
    const today = new Date(2026, 10, 30, 9, 40);
    expect(relativeDay(new Date(2026, 10, 30), today)).toBe("AUJOURD'HUI");
    expect(relativeDay(new Date(2026, 11, 1), today)).toBe('DEMAIN');
    expect(relativeDay(new Date(2026, 11, 2), today)).toBe('DANS 2 JOURS');
    expect(longDate(new Date(2026, 11, 1))).toBe('mardi 1er décembre');
  });

  it('à venir : confirmées, non terminées, dans l’ordre', () => {
    const now = new Date(2026, 10, 30, 9, 40);
    const list = upcoming(
      [
        booking({ id: 1, date: '2026-12-04' }),
        booking({ id: 2, date: '2026-12-02' }),
        booking({ id: 3, status: 'CANCELLED' }),
        booking({ id: 4, date: '2026-11-30', start: '08:00', end: '09:00' }),
        booking({ id: 5, date: '2026-11-30', start: '09:00', end: '10:00' }),
      ],
      now,
    );
    expect(list.map((b) => b.id)).toEqual([5, 2, 1]);
  });
});
