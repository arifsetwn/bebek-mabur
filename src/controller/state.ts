import { CENTER, initialStats, type Point, type Stats } from '../shared';
export interface RemoteState {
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
