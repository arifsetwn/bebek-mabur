import express from 'express';
import { createServer as httpServer } from 'node:http';
import { createServer as httpsServer } from 'node:https';
import { existsSync, readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { randomInt } from 'node:crypto';
import { resolve } from 'node:path';
import { Server } from 'socket.io';
import { isPoint, type Stats } from '../src/shared';

const app = express();
const port = Number(process.env.PORT || 8443);
const http = process.argv.includes('--http');
const keyPath = process.env.TLS_KEY || 'certs/key.pem';
const certPath = process.env.TLS_CERT || 'certs/cert.pem';
if (!http && (!existsSync(keyPath) || !existsSync(certPath))) {
  console.error('Sertifikat HTTPS belum ada. Ikuti README.md (mkcert), atau npm start -- --http untuk demo mouse saja.');
  process.exit(1);
}
const server = http ? httpServer(app) : httpsServer({key:readFileSync(keyPath),cert:readFileSync(certPath)},app);
const io = new Server(server,{maxHttpBufferSize: 10_000, serveClient:false});
let addresses: string[]=[];
try { addresses=Object.values(networkInterfaces()).flat().filter(x=>x && !x.internal && x.family==='IPv4').map(x=>x!.address); } catch { console.warn('Tidak dapat mendeteksi IP LAN secara otomatis. Masukkan alamat secara manual.'); }
app.get('/api/network',(_,res)=>res.json({addresses:process.env.NODE_ENV==='production'?[]:addresses,port,secure:!http||process.env.PUBLIC_ORIGIN?.startsWith('https://')===true,publicOrigin:process.env.PUBLIC_ORIGIN || null}));
app.get('/health',(_,res)=>res.json({ok:true}));
app.use(express.static(resolve('dist')));
app.get('/controller',(_,res)=>res.sendFile(resolve('dist/index.html')));
type Room = {host:string; controller?:string; token?:string; ready:boolean; latest?:Stats; lastAim:number; lastFire:number};
const rooms = new Map<string,Room>();
type Reply = (value:Record<string,unknown>)=>void;
function generateCode(){ let code:string; do{code=String(randomInt(100000,1000000))}while(rooms.has(code));return code; }
io.on('connection',socket=>{
  let roomCode:string | undefined;
  let role:'host'|'controller'|undefined;
  const get = ()=> roomCode ? rooms.get(roomCode) : undefined;
  socket.on('room:create',(reply:Reply)=>{
    if(typeof reply!=='function')return;
    if(role==='host' && get())return reply({ok:true,code:roomCode});
    if(role)return reply({ok:false,error:'Koneksi sudah terdaftar'});
    roomCode=generateCode(); role='host';
    rooms.set(roomCode,{host:socket.id,ready:false,lastAim:0,lastFire:0});
    reply({ok:true,code:roomCode});
  });
  socket.on('player:join',(data:unknown,reply:Reply)=>{
    if(typeof reply!=='function')return;
    if(!data || typeof data!=='object' || role==='host')return reply({ok:false,error:'Permintaan tidak valid'});
    const {code,token}=data as {code:string;token:string};
    const r=rooms.get(code);
    if(typeof code!=='string'||!/^\d{6}$/.test(code)||typeof token!=='string'||token.length<16||token.length>100||!r)return reply({ok:false,error:'Room tidak ditemukan. Periksa kode pada layar.'});
    if(role==='controller' && roomCode!==code)return reply({ok:false,error:'Muat ulang untuk berganti room.'});
    if(r.controller && r.controller!==socket.id && r.token!==token)return reply({ok:false,error:'Room sudah memiliki controller.'});
    if(r.controller && r.controller!==socket.id)io.sockets.sockets.get(r.controller)?.disconnect(true);
    r.controller=socket.id;r.token=token;r.ready=false;r.lastAim=0;r.lastFire=0;roomCode=code;role='controller';
    io.to(r.host).emit('player:connection',{connected:true,ready:false});
    reply({ok:true,stats:r.latest});
  });
  socket.on('player:ready',(ready:unknown)=>{
    const r=get();if(role!=='controller'||r?.controller!==socket.id||typeof ready!=='boolean')return;
    r.ready=ready;io.to(r.host).emit('player:connection',{connected:true,ready});
  });
  socket.on('player:start', () => {
    const room = get();
    if (role !== 'controller' || room?.controller !== socket.id || !room.ready) return;
    if (room.latest?.phase === 'lobby' || room.latest?.phase === 'finished')
      io.to(room.host).emit('player:start');
  });
  socket.on('player:aim',(p:unknown)=>{
    const r=get();const now=Date.now();if(role!=='controller'||r?.controller!==socket.id||!r.ready||!isPoint(p)||now-r.lastAim<10)return;
    r.lastAim=now;io.to(r.host).volatile.emit('player:aim',p);
  });
  socket.on('player:fire',(p:unknown)=>{
    const r=get();const now=Date.now();if(role!=='controller'||r?.controller!==socket.id||!r.ready||!isPoint(p)||now-r.lastFire<120)return;
    r.lastFire=now;io.to(r.host).emit('player:fire',p);
  });
  socket.on('player:reload',()=>{const r=get();if(role==='controller'&&r?.controller===socket.id&&r.ready)io.to(r.host).emit('player:reload');});
  socket.on('game:state',(state:Stats)=>{
    const r=get();if(role!=='host'||r?.host!==socket.id||!state||typeof state!=='object')return;
    r.latest=state;if(r.controller)io.to(r.controller).emit('game:state',state);
  });
  socket.on('disconnect',()=>{
    const r=get();if(!r)return;
    if(role==='host'&&r.host===socket.id){if(r.controller)io.to(r.controller).emit('room:closed');rooms.delete(roomCode!);}
    else if(role==='controller'&&r.controller===socket.id){r.controller=undefined;r.ready=false;io.to(r.host).emit('player:connection',{connected:false,ready:false});}
  });
});
server.listen(port,'0.0.0.0',()=>{const scheme=http?'http':'https';console.log('Bebek Mabur! running:');console.log(`${scheme}://localhost:${port}`);addresses.forEach(a=>console.log(`${scheme}://${a}:${port}`));});
