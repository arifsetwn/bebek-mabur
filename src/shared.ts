export type Point = { x: number; y: number };
export type Phase =
  'lobby' | 'countdown' | 'mouse' | 'paused' | 'playing' | 'finished';
export type Stats = {
  gold?: number;
  winner?: Seat | null;
  score: number;
  shots: number;
  hits: number;
  ammo: number;
  remaining: number;
  reloading: boolean;
  phase: Phase;
};
export const ROUND_SECONDS = 120;
export const CAPACITY = 6;
export const CENTER: Point = { x: 0.5, y: 0.5 };
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const isPoint = (p: unknown): p is Point => {
  if (!p || typeof p !== 'object') return false;
  const { x, y } = p as Point;
  return (
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    x >= 0 &&
    x <= 1 &&
    y >= 0 &&
    y <= 1
  );
};
export const accuracy = (shots: number, hits: number) =>
  shots ? Math.round((100 * hits) / shots) : 0;
export const initialStats = (): Stats => ({
  score: 0,
  shots: 0,
  hits: 0,
  ammo: CAPACITY,
  remaining: ROUND_SECONDS,
  reloading: false,
  phase: 'lobby',
});
export function formatTime(s: number) {
  return [Math.floor(s / 60), s % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}
export type Seat = 0 | 1;
export type Member = { connected: boolean; ready: boolean; name: string };
export type Roster = { duel: boolean; players: [Member, Member] };
export const seats = [0, 1] as const;
export function winner(a: Stats, b: Stats): Seat | null {
  const diff =
    a.score - b.score ||
    a.hits / Math.max(1, a.shots) - b.hits / Math.max(1, b.shots);
  return diff === 0 ? null : diff > 0 ? 0 : 1;
}
