import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { defaultDay, firstSlot } from '../../../shared/dates';
import { QuickSearch } from './quick-search';

describe('QuickSearch', () => {
  let fixture: ComponentFixture<QuickSearch>;

  async function open(now: Date): Promise<void> {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(QuickSearch);
    fixture.componentRef.setInput('now', now);
    await fixture.whenStable();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function params(): URLSearchParams {
    return new URLSearchParams(
      element().querySelector('a.go')!.getAttribute('href')!.split('?')[1],
    );
  }

  async function click(selector: string, text?: string): Promise<void> {
    const all = Array.from(element().querySelectorAll<HTMLButtonElement>(selector));
    (text ? all.find((b) => b.textContent?.includes(text)) : all[0])!.click();
    await fixture.whenStable();
  }

  it('premier créneau et jour proposés', () => {
    expect(firstSlot(new Date(2026, 10, 30, 9, 40))).toBe(4);
    expect(firstSlot(new Date(2026, 10, 30, 7, 0))).toBe(0);
    expect(defaultDay(new Date(2026, 10, 30, 21, 0))).toEqual(new Date(2026, 11, 1));
    expect(defaultDay(new Date(2026, 11, 5, 21, 0))).toEqual(new Date(2026, 11, 7));
  });

  it('valeurs par défaut transmises à la page Réserver', async () => {
    await open(new Date(2026, 10, 30, 9, 40));
    expect(params().get('date')).toBe('2026-11-30');
    expect(params().get('debut')).toBe('10:00');
    expect(params().get('fin')).toBe('11:00');
    expect(params().get('capacite')).toBe('25');
  });

  it('changer le jour puis le début garde la durée', async () => {
    await open(new Date(2026, 10, 30, 9, 40));
    await click('.fb', 'Date');
    await click('.cd:not(:disabled)', '2');
    expect(params().get('date')).toBe('2026-12-02');
    expect(params().get('debut')).toBe('08:00');

    await click('.fb', 'À');
    await click('.eo', '10:00');
    await click('.fb', 'De');
    await click('.hc', '14:00');
    expect(params().get('debut')).toBe('14:00');
    expect(params().get('fin')).toBe('16:00');
  });

  it('dimanches et jours passés désactivés', async () => {
    await open(new Date(2026, 11, 2, 9, 40));
    await click('.fb', 'Date');
    const disabled = Array.from(element().querySelectorAll<HTMLButtonElement>('.cd'))
      .filter((b) => b.disabled)
      .map((b) => b.getAttribute('aria-label'));
    expect(disabled).toContain('lundi 30 novembre');
    expect(disabled).toContain('dimanche 6 décembre, fermé');
    expect(disabled).not.toContain('mercredi 2 décembre');
  });

  it('capacité entre 5 et 300 par pas de 5', async () => {
    await open(new Date(2026, 10, 30, 9, 40));
    for (let i = 0; i < 6; i++) {
      await click('.ctl button[aria-label^="Cinq places de moins"]');
    }
    expect(params().get('capacite')).toBe('5');
  });
});
