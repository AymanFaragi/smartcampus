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
});
