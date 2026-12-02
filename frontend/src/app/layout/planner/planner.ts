import { Component, computed, input } from '@angular/core';

interface Room {
  name: string;
  bookings: [number, number][];
  problem?: boolean;
}

/** Créneaux de démonstration : la salle A-204 est libre de 10:00 à 12:00. */
const ROOMS: Room[] = [
  {
    name: 'A-101',
    bookings: [
      [8, 10],
      [13, 16],
    ],
  },
  {
    name: 'A-204',
    bookings: [
      [14, 15.5],
      [16, 18],
    ],
  },
  {
    name: 'B-204',
    bookings: [
      [8.5, 9.5],
      [10, 12.5],
      [17, 19],
    ],
  },
  {
    name: 'C-010',
    bookings: [
      [11, 13],
      [14.5, 16],
    ],
    problem: true,
  },
  {
    name: 'AMPHI-1',
    bookings: [
      [8, 12],
      [14, 17],
    ],
  },
  {
    name: 'A-103',
    bookings: [
      [9, 11],
      [15, 18.5],
    ],
  },
  {
    name: 'B-101',
    bookings: [
      [8, 9.5],
      [12, 14],
      [16.5, 18],
    ],
  },
];
const COMPACT = ['A-101', 'A-204', 'B-204', 'AMPHI-1', 'B-101'];

const LEFT = 110;
const TOP = 40;
const HOUR = 64;
const ROW = 64;

function time(hour: number): string {
  const h = Math.floor(hour);
  return `${String(h).padStart(2, '0')}:${hour % 1 ? '30' : '00'}`;
}

/** Illustration : planning d'une journée, salles en lignes et heures en colonnes. */
@Component({
  selector: 'app-planner',
  templateUrl: './planner.html',
  styleUrl: './planner.scss',
})
export class Planner {
  readonly compact = input(false);

  protected readonly hours = [8, 10, 12, 14, 16, 18].map((h) => ({
    x: LEFT + 6 + (h - 8) * HOUR,
    label: time(h),
  }));

  protected readonly rooms = computed(() => {
    const rooms = this.compact() ? ROOMS.filter((r) => COMPACT.includes(r.name)) : ROOMS;
    return rooms.map((room, i) => {
      const top = TOP + i * ROW;
      return {
        name: room.name,
        selected: room.name === 'A-204',
        problem: room.problem && !this.compact(),
        labelY: top + 38,
        delay: `${0.1 + i * 0.08}s`,
        blocks: room.bookings.map(([start, end]) => ({
          x: LEFT + (start - 8) * HOUR + 3.5,
          y: top + 10.5,
          width: (end - start) * HOUR - 7,
          label: end - start >= 2 ? `${time(start)}–${time(end)}` : null,
          textY: top + 36,
        })),
      };
    });
  });

  protected readonly height = computed(() => TOP + this.rooms().length * ROW);
  protected readonly bottom = computed(() => this.height());
  protected readonly columns = Array.from({ length: 13 }, (_, i) => LEFT + i * HOUR);
  protected readonly halves = Array.from({ length: 12 }, (_, i) => LEFT + 32 + i * HOUR);
  protected readonly rowLines = computed(() =>
    Array.from({ length: this.rooms().length + 1 }, (_, i) => TOP + i * ROW),
  );
  protected readonly problemY = TOP + 3 * ROW + 33;
}
