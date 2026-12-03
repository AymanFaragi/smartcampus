import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';

import {
  BUILDINGS,
  EQUIPMENT,
  EQUIPMENT_LABELS,
  Equipment,
  Room,
  RoomType,
  Rooms,
} from '../../core/rooms';
import { EquipmentIcon } from '../rooms/equipment-icon';
import { ADMIN_TYPES } from './admin-types';

type Field = 'code' | 'name' | 'building' | 'floor' | 'capacity' | 'type';

const REQUIRED = 'Champ obligatoire';
const CODE_TAKEN = 'Ce code existe déjà';
const CODE_PATTERN = /^[A-Z0-9-]{1,20}$/;
const MAX_FLOOR = 20;

/** Tiroir latéral : création (room = null) ou modification d'une salle. */
@Component({
  selector: 'app-room-form',
  imports: [EquipmentIcon],
  templateUrl: './room-form.html',
  styleUrl: './room-form.css',
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class RoomForm implements OnInit {
  private readonly api = inject(Rooms);

  readonly room = input<Room | null>(null);
  /** Salles déjà connues, pour signaler un code en double avant l'envoi. */
  readonly taken = input<readonly Room[]>([]);
  readonly saved = output<Room>();
  readonly closed = output<void>();

  protected readonly code = signal('');
  protected readonly name = signal('');
  protected readonly building = signal('A');
  protected readonly floor = signal(0);
  protected readonly capacity = signal('30');
  protected readonly type = signal<RoomType>('SALLE_COURS');
  protected readonly equipment = signal<Equipment[]>([]);

  protected readonly tried = signal(false);
  protected readonly saving = signal(false);
  protected readonly serverErrors = signal<Partial<Record<Field, string>>>({});
  protected readonly failure = signal<string | null>(null);

  protected readonly buildings = BUILDINGS.map((b) => ({
    value: b.value,
    label: b.value === 'AMPHI' ? 'Amphis' : `Bât. ${b.value}`,
  }));
  protected readonly types = Object.entries(ADMIN_TYPES) as [RoomType, string][];
  protected readonly allEquipment = EQUIPMENT;
  protected readonly equipmentLabels = EQUIPMENT_LABELS;

  protected readonly floorLabel = computed(() =>
    this.floor() === 0 ? 'RDC' : `Étage ${this.floor()}`,
  );

  private readonly localErrors = computed(() => {
    const errors: Partial<Record<Field, string>> = {};
    const code = this.normalizedCode();
    const current = this.room();
    if (!code) {
      errors.code = REQUIRED;
    } else if (!CODE_PATTERN.test(code)) {
      errors.code = 'Lettres, chiffres et tirets (20 au plus)';
    } else if (this.taken().some((r) => r.code === code && r.id !== current?.id)) {
      errors.code = CODE_TAKEN;
    }
    if (!this.name().trim()) {
      errors.name = REQUIRED;
    }
    const capacity = Number(this.capacity());
    if (!(capacity >= 1 && capacity <= 500)) {
      errors.capacity = 'Capacité entre 1 et 500';
    }
    return errors;
  });

  ngOnInit(): void {
    const room = this.room();
    if (room) {
      this.code.set(room.code);
      this.name.set(room.name);
      this.building.set(room.building);
      this.floor.set(room.floor);
      this.capacity.set(String(room.capacity));
      this.type.set(room.type);
      this.equipment.set([...room.equipment]);
    }
  }

  /** Erreur affichée sous un champ, seulement après une tentative d'enregistrement. */
  protected error(field: Field): string | null {
    return (
      this.serverErrors()[field] ?? (this.tried() ? (this.localErrors()[field] ?? null) : null)
    );
  }

  protected setCode(value: string): void {
    this.code.set(value.toUpperCase());
    this.clear('code');
  }

  protected setName(value: string): void {
    this.name.set(value);
    this.clear('name');
  }

  protected setCapacity(value: string): void {
    this.capacity.set(value.replace(/[^0-9]/g, '').slice(0, 3));
    this.clear('capacity');
  }

  protected stepCapacity(delta: number): void {
    const current = Number(this.capacity()) || 0;
    this.setCapacity(String(Math.min(500, Math.max(1, current + delta))));
  }

  protected stepFloor(delta: number): void {
    this.floor.update((floor) => Math.min(MAX_FLOOR, Math.max(0, floor + delta)));
    this.clear('floor');
  }

  protected toggleEquipment(item: Equipment): void {
    this.equipment.update((selected) =>
      selected.includes(item)
        ? selected.filter((other) => other !== item)
        : EQUIPMENT.filter((other) => other === item || selected.includes(other)),
    );
  }

  protected save(): void {
    this.tried.set(true);
    this.failure.set(null);
    if (Object.keys(this.localErrors()).length > 0 || this.saving()) {
      return;
    }
    const input = {
      code: this.normalizedCode(),
      name: this.name().trim(),
      building: this.building(),
      floor: this.floor(),
      capacity: Number(this.capacity()),
      type: this.type(),
      equipment: this.equipment(),
    };
    const room = this.room();
    this.saving.set(true);
    (room ? this.api.update(room.id, input) : this.api.create(input)).subscribe({
      next: (result) => {
        this.saving.set(false);
        this.saved.emit(result);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.showError(error);
      },
    });
  }

  private normalizedCode(): string {
    return this.code().trim().toUpperCase();
  }

  /** Une nouvelle saisie efface l'erreur renvoyée par le serveur pour ce champ. */
  private clear(field: Field): void {
    if (this.serverErrors()[field]) {
      this.serverErrors.update((errors) => ({ ...errors, [field]: undefined }));
    }
  }

  private showError(error: unknown): void {
    const fallback = 'Enregistrement impossible. Réessayez dans quelques instants.';
    if (!(error instanceof HttpErrorResponse)) {
      this.failure.set(fallback);
      return;
    }
    const detail = typeof error.error?.detail === 'string' ? error.error.detail : null;
    if (error.status === 409) {
      this.serverErrors.set({ code: detail ?? CODE_TAKEN });
    } else if (error.status === 400 && error.error?.errors) {
      this.serverErrors.set(error.error.errors as Partial<Record<Field, string>>);
    } else if (error.status === 404) {
      this.failure.set("Cette salle n'existe plus.");
    } else {
      this.failure.set(detail ?? fallback);
    }
  }
}
