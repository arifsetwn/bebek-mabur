import type { Seat, Roster } from '../shared';
import { CENTER, initialStats, type Point, type Stats } from '../shared';
export interface RemoteState {
  seat: Seat;
  room?: Roster;
  joined: boolean;
  calibrated: boolean;
  sensorOn: boolean;
  editing: boolean;
  mode: 'sensor' | 'touch';
  point: Point;
  lastSample: number;
  stats: Stats;
}
export function initialRemote(): RemoteState {
  return {
    seat: 0,
    joined: false,
    calibrated: false,
    sensorOn: false,
    editing: false,
    mode: 'sensor',
    point: { ...CENTER },
    lastSample: 0,
    stats: initialStats(),
  };
}
