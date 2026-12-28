import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { room } from '../../../testing';
import { RoomBooking, nextDays, slotTime } from './room-booking';

describe('RoomBooking', () => {
  let fixture: ComponentFixture<RoomBooking>;

  async function open(): Promise<void> {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(RoomBooking);
    fixture.componentRef.setInput('room', room());
    await fixture.whenStable();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function pick(slot: number): Promise<void> {
    element().querySelectorAll<HTMLButtonElement>('.cell')[slot].click();
    await fixture.whenStable();
  }

  function link(): URLSearchParams {
    const href = element().querySelector('a.cta')!.getAttribute('href')!;
    return new URLSearchParams(href.split('?')[1]);
  }

  // Lundi 7 décembre 2026, 7 h : tous les créneaux du jour sont encore libres.
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 7, 7) }));
  afterEach(() => vi.useRealTimers());

  it('heures des demi-heures', () => {
    expect(slotTime(0)).toBe('08:00');
    expect(slotTime(3)).toBe('09:30');
    expect(slotTime(24)).toBe('20:00');
  });

  it('six jours ouvrés, sans dimanche', () => {
    const days = nextDays(new Date(2026, 11, 5));
    expect(days.map((d) => d.getDate())).toEqual([5, 7, 8, 9, 10, 11]);
  });

  it('début puis fin, transmis à la réservation', async () => {
    await open();
    await pick(2);
    await pick(5);
    const params = link();
    expect(params.get('salle')).toBe('4');
    expect(params.get('debut')).toBe('09:00');
    expect(params.get('fin')).toBe('11:00');
    expect(element().textContent).toContain('30 PERS. MAX.');
  });

  it('au plus 4 heures', async () => {
    await open();
    await pick(0);
    await pick(20);
    expect(element().textContent).toContain('Durée limitée à 4 heures');
    expect(link().get('fin')).toBe('12:00');
  });

  it('propose 10 h à 12 h le matin', async () => {
    await open();
    expect(link().get('date')).toBe('2026-12-07');
    expect(link().get('debut')).toBe('10:00');
    expect(link().get('fin')).toBe('12:00');
  });

  it("l'après-midi : ne propose pas un créneau déjà passé", async () => {
    vi.setSystemTime(new Date(2026, 11, 7, 15, 10));
    await open();
    expect(link().get('date')).toBe('2026-12-07');
    expect(link().get('debut')).toBe('15:30');
    expect(link().get('fin')).toBe('17:30');
    const cells = element().querySelectorAll<HTMLButtonElement>('.cell');
    expect(cells[14].disabled).toBe(true);
    expect(cells[15].disabled).toBe(false);
  });

  it('retour à aujourd’hui avec une heure passée : avance le créneau', async () => {
    vi.setSystemTime(new Date(2026, 11, 7, 15, 10));
    await open();
    const days = element().querySelectorAll<HTMLButtonElement>('.day');
    days[1].click();
    await fixture.whenStable();
    await pick(0);
    expect(link().get('debut')).toBe('08:00');
    days[0].click();
    await fixture.whenStable();
    expect(link().get('debut')).toBe('15:30');
  });

  it('campus fermé pour la journée : commence le lendemain', async () => {
    vi.setSystemTime(new Date(2026, 11, 7, 21));
    await open();
    expect(link().get('date')).toBe('2026-12-08');
    expect(link().get('debut')).toBe('10:00');
  });
});
