import express from 'express';
import { createServer as httpServer } from 'node:http';
import { createServer as httpsServer } from 'node:https';
import { existsSync, readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { randomInt } from 'node:crypto';
import { resolve } from 'node:path';
import { Server } from 'socket.io';
import { seats, isPoint, type Seat, type Stats } from '../src/shared';

const app = express();
const port = Number(process.env.PORT || 8443);
const http = process.argv.includes('--http');
const keyPath = process.env.TLS_KEY || 'certs/key.pem';
const certPath = process.env.TLS_CERT || 'certs/cert.pem';
if (!http && (!existsSync(keyPath) || !existsSync(certPath))) {
  console.error(
    'Sertifikat HTTPS belum ada. Ikuti README.md (mkcert), atau npm start -- --http untuk demo mouse saja.',
  );
  process.exit(1);
}
const server = http
  ? httpServer(app)
  : httpsServer(
      { key: readFileSync(keyPath), cert: readFileSync(certPath) },
      app,
    );
const io = new Server(server, {
  maxHttpBufferSize: 10_000,
  serveClient: false,
});
let addresses: string[] = [];
try {
  addresses = Object.values(networkInterfaces())
    .flat()
    .filter((x) => x && !x.internal && x.family === 'IPv4')
    .map((x) => x!.address);
} catch {
  console.warn(
    'Tidak dapat mendeteksi IP LAN secara otomatis. Masukkan alamat secara manual.',
  );
}
app.get('/api/network', (_, res) =>
  res.json({
    addresses: process.env.NODE_ENV === 'production' ? [] : addresses,
    port,
    secure: !http || process.env.PUBLIC_ORIGIN?.startsWith('https://') === true,
    publicOrigin: process.env.PUBLIC_ORIGIN || null,
  }),
);
app.get('/health', (_, res) => res.json({ ok: true }));
app.use(express.static(resolve('dist')));
app.get('/controller', (_, res) => res.sendFile(resolve('dist/index.html')));
type Slot = {
  id?: string;
  token?: string;
  ready: boolean;
  name: string;
  lastAim: number;
  lastFire: number;
  latest?: Stats;
};
const empty = (): Slot => ({ ready: false, name: '', lastAim: 0, lastFire: 0 });
type Room = { host: string; duel: boolean; slots: [Slot, Slot] };
const rooms = new Map<string, Room>();
type Reply = (value: Record<string, unknown>) => void;
function generateCode() {
  let code: string;
  do {
    code = String(randomInt(100000, 1000000));
  } while (rooms.has(code));
  return code;
}
function roster(r: Room) {
  const info = {
    duel: r.duel,
    players: r.slots.map((s) => ({
      connected: !!s.id,
      ready: s.ready,
      name: s.name,
    })),
  };
  io.to(r.host).emit('room:roster', info);
  r.slots.forEach((s, i) => {
    if (s.id) io.to(s.id).emit('room:roster', info, i);
  });
}
function announce(r: Room, i: Seat) {
  const s = r.slots[i];
  io.to(r.host).emit(
    'player:connection',
    { connected: !!s.id, ready: s.ready },
    i,
  );
  roster(r);
}
io.on('connection', (socket) => {
  let code = '',
    seat: Seat = 0;
  const room = () => rooms.get(code);
  const host = () => {
    const r = room();
    return r?.host === socket.id ? r : undefined;
  };
  function player() {
    const r = room();
    if (r && r.slots[seat].id === socket.id) return { r, s: r.slots[seat] };
  }
  socket.on('room:create', (reply: Reply) => {
    if (typeof reply !== 'function') return;
    if (room()) return reply({ ok: !!host(), code });
    code = generateCode();
    rooms.set(code, {
      host: socket.id,
      duel: false,
      slots: [empty(), empty()],
    });
    reply({ ok: true, code });
  });
  socket.on('room:mode', (duel: boolean) => {
    const r = host();
    if (
      !r ||
      typeof duel !== 'boolean' ||
      r.duel === duel ||
      !['lobby', 'finished'].includes(r.slots[0].latest?.phase ?? 'lobby')
    )
      return;
    r.duel = duel;
    if (!duel) {
      const second = r.slots[1];
      if (second.id) io.to(second.id).emit('room:closed');
      r.slots[1] = empty();
    }
    roster(r);
  });
  socket.on('player:join', (data: unknown, reply: Reply) => {
    if (typeof reply !== 'function') return;
    if (!data || typeof data !== 'object' || host())
      return reply({ ok: false, error: 'Permintaan tidak valid' });
    const { code: requested, token } = data as { code: string; token: string };
    const r = rooms.get(requested);
    if (
      !r ||
      typeof token !== 'string' ||
      token.length < 16 ||
      token.length > 100
    )
      return reply({
        ok: false,
        error: 'Room tidak ditemukan. Periksa kode pada layar.',
      });
    if (player() && (requested !== code || player()?.s.token !== token))
      return reply({ ok: false, error: 'Muat ulang untuk berganti room.' });
    const locked =
      r.duel &&
      ['playing', 'paused', 'countdown'].includes(
        r.slots[0].latest?.phase ?? '',
      );
    const index =
      seats.find((i) => r.slots[i].token === token) ??
      (!locked
        ? seats.find((i) => (i === 0 || r.duel) && !r.slots[i].id)
        : undefined);
    if (index === undefined)
      return reply({ ok: false, error: 'Ruang permainan sudah penuh.' });
    code = requested;
    seat = index;
    const s = r.slots[seat],
      previous = s.id;
    if (s.token !== token) s.name = '';
    Object.assign(s, {
      token,
      id: socket.id,
      ready: false,
      lastAim: 0,
      lastFire: 0,
    });
    if (previous && previous !== socket.id)
      io.sockets.sockets.get(previous)?.disconnect(true);
    announce(r, seat);
    reply({ ok: true, stats: s.latest });
  });
  socket.on('player:name', (name: unknown) => {
    const p = player();
    if (
      !p ||
      typeof name !== 'string' ||
      !p.r.duel ||
      !['lobby', 'finished'].includes(p.s.latest?.phase ?? 'lobby')
    )
      return;
    p.s.name = name.trim().slice(0, 12);
    roster(p.r);
  });
  socket.on('player:ready', (ready: boolean) => {
    const p = player();
    if (!p || typeof ready !== 'boolean') return;
    p.s.ready = ready;
    announce(p.r, seat);
  });
  socket.on('player:start', () => {
    const p = player();
    if (
      p?.s.ready &&
      (!p.r.duel || p.r.slots.every((s) => s.ready)) &&
      ['lobby', 'finished'].includes(p.s.latest?.phase ?? '')
    )
      io.to(p.r.host).emit('player:start', seat);
  });
  socket.on('player:aim', (point: unknown) => {
    const p = player(),
      now = Date.now();
    if (!p?.s.ready || !isPoint(point) || now - p.s.lastAim < 10) return;
    p.s.lastAim = now;
    io.to(p.r.host).volatile.emit('player:aim', point, seat);
  });
  socket.on('player:fire', (point: unknown) => {
    const p = player(),
      now = Date.now();
    if (!p?.s.ready || !isPoint(point) || now - p.s.lastFire < 120) return;
    p.s.lastFire = now;
    io.to(p.r.host).emit('player:fire', point, seat);
  });
  socket.on('player:reload', () => {
    const p = player();
    if (p?.s.ready) io.to(p.r.host).emit('player:reload', seat);
  });
  socket.on('game:state', (first: Stats, second?: Stats) => {
    const r = host();
    if (!r || !first || typeof first !== 'object') return;
    for (const i of seats) {
      const s = r.slots[i],
        data = i ? second : first;
      if (!data || (i && !r.duel)) continue;
      s.latest = data;
      if (s.id) io.to(s.id).emit('game:state', data);
    }
  });
  socket.on('disconnect', () => {
    const r = host(),
      p = player();
    if (r) {
      for (const s of r.slots) if (s.id) io.to(s.id).emit('room:closed');
      rooms.delete(code);
    } else if (p) {
      p.s.id = undefined;
      p.s.ready = false;
      announce(p.r, seat);
    }
  });
});
server.listen(port, '0.0.0.0', () => {
  const scheme = http ? 'http' : 'https';
  console.log('Bebek Mabur! running:');
  console.log(`${scheme}://localhost:${port}`);
  addresses.forEach((a) => console.log(`${scheme}://${a}:${port}`));
});
