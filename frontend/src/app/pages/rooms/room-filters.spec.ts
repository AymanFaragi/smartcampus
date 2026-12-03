import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NO_SEARCH, RoomSearch } from '../../core/rooms';
import { RoomFilters } from './room-filters';

describe('RoomFilters', () => {
  let fixture: ComponentFixture<RoomFilters>;
  let emitted: RoomSearch[];

  async function open(value: RoomSearch = NO_SEARCH): Promise<void> {
    fixture = TestBed.createComponent(RoomFilters);
    fixture.componentRef.setInput('value', value);
    emitted = [];
    fixture.componentInstance.search.subscribe((search) => emitted.push(search));
    await fixture.whenStable();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function click(selector: string, text?: string): Promise<void> {
    const buttons = Array.from(element().querySelectorAll<HTMLButtonElement>(selector));
    const button = text ? buttons.find((b) => b.textContent?.includes(text)) : buttons[0];
    button!.click();
    await fixture.whenStable();
  }

  it('les choix restent en brouillon jusqu’à « Rechercher »', async () => {
    await open();

    await click('.fb', 'Bâtiment');
    await click('.opt', 'Bâtiment B');
    await click('.fb', 'Type');
    await click('.opt', 'Labo');
    await click('.ctl button[aria-label^="Augmenter"]');
    await click('.ctl button[aria-label^="Augmenter"]');
    await click('.fb', 'Équipements');
    await click('.opt', 'Visio');
    await click('.opt', 'Projecteur');
    await click('.toggle');
    expect(emitted).toEqual([]);
    expect(element().textContent).toContain('≥ 20');

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(emitted).toEqual([
      {
        building: 'B',
        type: 'LABO',
        minCapacity: 20,
        equipment: ['PROJECTEUR', 'VISIO'],
        withoutProblems: true,
      },
    ]);
  });

  it('retirer une puce relance la recherche sans ce critère', async () => {
    await open({ ...NO_SEARCH, type: 'AMPHI', minCapacity: 100 });

    await click('.chip button', '');
    expect(emitted).toEqual([{ ...NO_SEARCH, minCapacity: 100 }]);
  });

  it('un clic ailleurs ferme le menu', async () => {
    await open();
    await click('.fb', 'Type');
    expect(element().querySelector('.dd')).not.toBeNull();

    document.body.click();
    await fixture.whenStable();
    expect(element().querySelector('.dd')).toBeNull();
  });
});
