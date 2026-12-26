import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { io, type Socket } from 'socket.io-client';
import { initialStats } from '../src/shared';

function ack(socket:Socket,event:string,...args:unknown[]):Promise<any>{return socket.timeout(3000).emitWithAck(event,...args);}
function event(socket:Socket,name:string):Promise<any>{return new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('Timeout: '+name)),3000);socket.once(name,(p)=>{clearTimeout(t);resolve(p);});});}
test('HTTPS Socket.IO room pairing, ready, aim, FIRE, reload, status and disconnect',{timeout:20000},async()=>{
  const dir=mkdtempSync(join(tmpdir(),'duck-socket-'));
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1','-keyout',join(dir,'key.pem'),'-out',join(dir,'cert.pem')],{stdio:'ignore'});
  const port=19000+Math.floor(Math.random()*1000);
  const server=spawn(process.execPath,['--import','tsx','server/index.ts'],{env:{...process.env,PORT:String(port),TLS_KEY:join(dir,'key.pem'),TLS_CERT:join(dir,'cert.pem')},stdio:['ignore','pipe','pipe']});
  const clients:Socket[]=[];
  try{
    await new Promise<void>((resolve,reject)=>{const t=setTimeout(()=>reject(Error('Server timeout')),5000);server.stdout.on('data',d=>{if(String(d).includes('running:')){clearTimeout(t);resolve();}});server.on('exit',c=>reject(Error('Server exited '+c)));});
    async function connect(){const s=io('https://127.0.0.1:'+port,{rejectUnauthorized:false,transports:['websocket'],reconnection:false,timeout:2500});clients.push(s);await new Promise<void>((resolve,reject)=>{s.once('connect',resolve);s.once('connect_error',reject);});return s;}
    const host=await connect(),phone=await connect(),other=await connect();
    const room=await ack(host,'room:create');assert.equal(room.ok,true);assert.match(room.code,/^\d{6}$/);
    assert.equal((await ack(other,'player:join',{code:'000000',token:'1234567890123456'})).ok,false);
    let incoming=event(host,'player:connection');
    assert.equal((await ack(phone,'player:join',{code:room.code,token:'controller-token-1234'})).ok,true);
    assert.deepEqual(await incoming,{connected:true,ready:false});
    assert.equal((await ack(other,'player:join',{code:room.code,token:'other-controller-1234'})).ok,false);
    incoming=event(host,'player:connection');phone.emit('player:ready',true);assert.deepEqual(await incoming,{connected:true,ready:true});
    const p={x:.31,y:.75};incoming=event(host,'player:aim');phone.emit('player:aim',p);assert.deepEqual(await incoming,p);
    incoming=event(host,'player:fire');phone.emit('player:fire',p);assert.deepEqual(await incoming,p);
    incoming=event(host,'player:reload');phone.emit('player:reload');await incoming;
    incoming=event(phone,'game:state');const state={...initialStats(),phase:'playing',score:100};host.emit('game:state',state);assert.deepEqual(await incoming,state);
    incoming=event(host,'player:connection');phone.disconnect();assert.deepEqual(await incoming,{connected:false,ready:false});
  }finally{clients.forEach(s=>s.disconnect());server.kill();rmSync(dir,{recursive:true,force:true});}
});
