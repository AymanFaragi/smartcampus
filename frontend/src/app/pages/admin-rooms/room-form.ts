import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import {
  EQUIPMENT,
  EQUIPMENT_LABELS,
  Equipment,
  ROOM_TYPES,
  Room,
  RoomInput,
  RoomType,
  Rooms,
} from '../../core/rooms';

type Field = 'code' | 'name' | 'building' | 'floor' | 'capacity' | 'type';

const MESSAGES: Record<Field, string> = {
  code: 'Code obligatoire : lettres, chiffres et tirets (20 au plus)',
  name: 'Le nom est obligatoire',
  building: 'Le bâtiment est obligatoire',
  floor: 'Étage entre 0 et 20',
  capacity: 'Capacité entre 1 et 500',
  type: 'Le type est obligatoire',
};

/** Panneau latéral : création (room = null) ou modification d'une salle. */
@Component({
  selector: 'app-room-form',
  imports: [ReactiveFormsModule],
  templateUrl: './room-form.html',
  styleUrl: './room-form.css',
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class RoomForm implements OnInit {
  private readonly api = inject(Rooms);

  readonly room = input<Room | null>(null);
  readonly saved = output<Room>();
  readonly closed = output<void>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    code: [
      '',
      [Validators.required, Validators.maxLength(20), Validators.pattern(/^\s*[A-Za-z0-9-]+\s*$/)],
    ],
    name: ['', [Validators.required, Validators.maxLength(100)]],
    building: ['', [Validators.required, Validators.maxLength(50)]],
    floor: [0, [Validators.required, Validators.min(0), Validators.max(20)]],
    capacity: [30, [Validators.required, Validators.min(1), Validators.max(500)]],
    type: ['SALLE_COURS' as RoomType, Validators.required],
  });

  protected readonly equipment = signal<Equipment[]>([]);
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly serverErrors = signal<Partial<Record<Field, string>>>({});
  protected readonly failure = signal<string | null>(null);

  protected readonly allEquipment = EQUIPMENT;
  protected readonly equipmentLabels = EQUIPMENT_LABELS;
  protected readonly types = Object.entries(ROOM_TYPES) as [RoomType, string][];

  ngOnInit(): void {
    const room = this.room();
    if (room) {
      this.form.setValue({
        code: room.code,
        name: room.name,
        building: room.building,
        floor: room.floor,
        capacity: room.capacity,
        type: room.type,
      });
      this.equipment.set([...room.equipment]);
    }
  }

  protected error(field: Field): string | null {
    const server = this.serverErrors()[field];
    if (server) {
      return server;
    }
    const control = this.form.controls[field];
    return (this.submitted() || control.touched) && control.invalid ? MESSAGES[field] : null;
  }

  protected toggleEquipment(item: Equipment): void {
    this.equipment.update((selected) =>
      selected.includes(item)
        ? selected.filter((other) => other !== item)
        : EQUIPMENT.filter((other) => other === item || selected.includes(other)),
    );
  }

  /** Une nouvelle saisie efface l'erreur renvoyée par le serveur pour ce champ. */
  protected edited(field: Field): void {
    if (this.serverErrors()[field]) {
      this.serverErrors.update((errors) => ({ ...errors, [field]: undefined }));
    }
  }

  protected submit(): void {
    this.submitted.set(true);
    this.failure.set(null);
    if (this.form.invalid || this.saving()) {
      return;
    }
    const value = this.form.getRawValue();
    const input: RoomInput = {
      ...value,
      code: value.code.trim().toUpperCase(),
      name: value.name.trim(),
      building: value.building.trim().toUpperCase(),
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

  private showError(error: unknown): void {
    if (!(error instanceof HttpErrorResponse)) {
      this.failure.set('Enregistrement impossible. Réessayez dans quelques instants.');
      return;
    }
    const detail = typeof error.error?.detail === 'string' ? error.error.detail : null;
    if (error.status === 409) {
      this.serverErrors.set({ code: detail ?? 'Ce code existe déjà' });
    } else if (error.status === 400 && error.error?.errors) {
      this.serverErrors.set(error.error.errors as Partial<Record<Field, string>>);
    } else if (error.status === 404) {
      this.failure.set("Cette salle n'existe plus.");
    } else {
      this.failure.set(detail ?? 'Enregistrement impossible. Réessayez dans quelques instants.');
    }
  }
}
