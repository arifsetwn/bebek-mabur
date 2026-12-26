import './style.css';
import { io } from 'socket.io-client';
import QRCode from 'qrcode';
import { LakeScene } from './scene';
import { MotionAim, shakeMagnitude } from './motion';
import { accuracy, CAPACITY, CENTER, clamp, formatTime, initialStats, ROUND_SECONDS, type Point, type Stats } from './shared';

const app=document.querySelector<HTMLElement>('#app')!;
const socket=io({autoConnect:false});
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const route=location.pathname==='/controller';
const brand='<div class="brand"><span class="brand-icon">⌁</span><span> BEBEK <b>MABUR!</b><small>ARKADE DANAU • V0.1</small></span></div>';
if(route) controller();else host();

function host(){
  app.innerHTML=`
  <div id="world"></div><div id="cross" class="cross"><i></i><b></b></div><div id="flash"></div>
  <header class="topbar">${brand}<div class="top-actions"><span id="connection" class="connection"><i></i> Menunggu controller</span><button id="full" class="icon-button" title="Layar penuh" aria-label="Layar penuh">⛶</button></div></header>
  <div id="hud" class="hud hidden"><div class="hud-card"><span>SKOR</span><strong id="score">0</strong></div><div class="hud-card time"><span>WAKTU TERSISA</span><strong id="timer">02:00</strong><div class="time-track"><div id="timeFill"></div></div></div><div class="hud-card"><span>GELOMBANG</span><strong id="wave">01 <small>/ 05</small></strong></div></div>
  <div id="toast" class="toast" aria-live="polite"></div>
  <section id="lobby" class="overlay lobby">
    <div class="intro"><span class="eyebrow"><span></span> BIDIK, TEMBAK, OJO MELESET!</span><h1>Bidik.<br>Ikuti.<br><em>Tembak.</em></h1><p>Kejar bebek terbang di danau dan pecahkan skor tertinggimu dalam 120 detik.</p><div class="legend"><span><i class="dot green"></i> Biasa <b>100</b></span><span><i class="dot cream"></i> Cepat <b>250</b></span><span><i class="dot black"></i> Liar <b>500</b></span><span><i class="dot gold"></i> Emas <b>1000</b></span></div></div>
    <div class="pair panel"><span class="overline">MAIN DENGAN SMARTPHONE</span><h2>Hubungkan controller</h2><div class="qr-area"><img id="qr" alt="QR code untuk membuka controller" hidden><div id="qrLoading" class="qr-placeholder">Menyiapkan room…</div><div class="room-info"><span>KODE ROOM</span><strong id="roomCode">------</strong><small id="roomStatus">Pindai QR dengan HP untuk bergabung.</small></div></div><label for="origin">Alamat game untuk HP</label><div class="origin-row"><input id="origin" type="url" placeholder="https://192.168.1.2:8443"><button id="qrUpdate" class="secondary">QR</button></div><a id="controllerLink" target="_blank" rel="noopener">Buka controller ↗</a><button id="start" class="primary" disabled>Mulai dengan HP <span>→</span></button><button id="mouse" class="secondary wide">Coba dengan mouse</button><p id="networkHint" class="hint"></p></div>
  </section>
  <footer id="gameFooter" class="game-footer hidden"><div class="hud-card ammo-card"><span>AMUNISI <b id="ammoText">6/6</b></span><div id="ammo" class="ammo"></div><small id="reloadStatus">R untuk reload (mode mouse)</small></div><div class="hud-card"><span>AKURASI</span><strong id="accuracy">0%</strong></div><button class="secondary" id="end">Akhiri ronde</button></footer>
  <section id="result" class="overlay hidden"><div class="panel result"><span class="overline">RONDE SELESAI</span><h2>Hasil perburuan</h2><strong class="big-score" id="finalScore">0</strong><div class="result-grid"><div><small>TERKENA</small><strong id="finalHits">0</strong></div><div><small>TEMBAKAN</small><strong id="finalShots">0</strong></div><div><small>AKURASI</small><strong id="finalAccuracy">0%</strong></div></div><button id="again" class="primary">Main lagi <span>↻</span></button><button id="back" class="secondary wide">Kembali ke lobby</button></div></section>`;
  let lake:LakeScene;
  try{lake=new LakeScene($('world'))}catch(e){$('world').innerHTML='<div class="error">WebGL tidak tersedia. Aktifkan hardware acceleration atau gunakan browser lain.</div>';$<HTMLButtonElement>('mouse').disabled=true;console.error(e);return;}
  let stats=initialStats(),aim:Point={...CENTER},ready=false,connected=false,mode:'mouse'|'phone'='mouse';
  let code='',endAt=0,reloadAt=0,lastFire=0,lastFrame=performance.now(),renderedSecond=-1,toastTimeout=0,roundWave=1;
  function sendState(){if(socket.connected)socket.emit('game:state',stats);}
  function draw(){
    $('score').textContent=stats.score.toLocaleString('id-ID');$('timer').textContent=formatTime(stats.remaining);$('timeFill').style.width=(stats.remaining/ROUND_SECONDS*100)+'%';$('wave').innerHTML=String(roundWave).padStart(2,'0')+' <small>/ 05</small>';
    $('ammoText').textContent=stats.ammo+'/'+CAPACITY;$('ammo').innerHTML=Array.from({length:CAPACITY},(_,i)=>'<i class="'+(i<stats.ammo?'loaded':'')+'"></i>').join('');
    $('accuracy').textContent=accuracy(stats.shots,stats.hits)+'%';$('reloadStatus').textContent=stats.reloading?'Mengisi amunisi…':mode==='mouse'?'R untuk reload':'Tekan RELOAD pada HP';
  }
  function setAim(p:Point){aim=p;$('cross').style.left=p.x*100+'%';$('cross').style.top=p.y*100+'%';}
  function toast(message:string){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimeout);toastTimeout=window.setTimeout(()=>$('toast').classList.remove('show'),700);}
  function start(selected:'mouse'|'phone'){
    if(selected==='phone'&&!ready)return;
    mode=selected;stats={...initialStats(),phase:'playing'};endAt=performance.now()+ROUND_SECONDS*1000;reloadAt=0;lastFire=0;roundWave=1;renderedSecond=-1;lake.clear();setAim(CENTER);
    $('lobby').classList.add('hidden');$('result').classList.add('hidden');$('hud').classList.remove('hidden');$('gameFooter').classList.remove('hidden');$('cross').classList.add('active');$('world').classList.toggle('mouse-mode',selected==='mouse');draw();sendState();
  }
  function finish(){if(stats.phase!=='playing')return;stats.phase='finished';stats.reloading=false;lake.clear();$('cross').classList.remove('active');$('hud').classList.add('hidden');$('gameFooter').classList.add('hidden');$('world').classList.remove('mouse-mode');$('result').classList.remove('hidden');
    $('finalScore').textContent=stats.score.toLocaleString('id-ID');$('finalHits').textContent=String(stats.hits);$('finalShots').textContent=String(stats.shots);$('finalAccuracy').textContent=accuracy(stats.shots,stats.hits)+'%';sendState();
  }
  function reload(){if(stats.phase!=='playing'||stats.reloading||stats.ammo===CAPACITY)return;stats.reloading=true;reloadAt=performance.now()+850;draw();sendState();toast('RELOAD');}
  function fire(p:Point){
    const now=performance.now();if(stats.phase!=='playing'||now>=endAt||stats.reloading||now-lastFire<150)return;
    if(!stats.ammo){toast('AMUNISI HABIS');return;}lastFire=now;setAim(p);stats.ammo--;stats.shots++;const points=lake.shoot(p);
    if(points){stats.hits++;stats.score+=points;toast('+'+points+' POIN');$('cross').classList.add('hit');setTimeout(()=>$('cross').classList.remove('hit'),180);}
    $('flash').animate([{opacity:.28},{opacity:0}],{duration:110});draw();sendState();
  }
  function loop(now:number){const dt=Math.min(.05,(now-lastFrame)/1000);lastFrame=now;
    if(stats.phase==='playing'){
      stats.remaining=Math.max(0,Math.ceil((endAt-now)/1000));roundWave=Math.min(5,1+Math.floor((ROUND_SECONDS-stats.remaining)/24));
      if(stats.remaining===0)finish();else{
        if(stats.reloading&&now>=reloadAt){stats.ammo=CAPACITY;stats.reloading=false;draw();sendState();}
        if(renderedSecond!==stats.remaining){renderedSecond=stats.remaining;draw();sendState();}
      }
    }
    lake.update(dt,stats.phase==='playing',roundWave);requestAnimationFrame(loop);}
  requestAnimationFrame(loop);
  $('mouse').onclick=()=>start('mouse');$('start').onclick=()=>start('phone');$('end').onclick=finish;$('again').onclick=()=>start(mode==='phone'&&ready?'phone':'mouse');
  $('back').onclick=()=>{stats=initialStats();$('result').classList.add('hidden');$('lobby').classList.remove('hidden');sendState();};
  $('full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>{});};
  const world=$('world');
  function pointer(e:PointerEvent){const b=world.getBoundingClientRect();return {x:clamp((e.clientX-b.left)/b.width),y:clamp((e.clientY-b.top)/b.height)};}
  world.addEventListener('pointermove',e=>{if(mode==='mouse'&&stats.phase==='playing')setAim(pointer(e));});
  world.addEventListener('pointerdown',e=>{if(mode==='mouse'&&stats.phase==='playing'&&e.button===0)fire(pointer(e));});
  window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='r'&&mode==='mouse')reload();});
  function status(){const statusEl=$('connection');statusEl.innerHTML='<i></i> '+(ready?'Controller siap':connected?'HP terhubung · kalibrasi':'Menunggu controller');statusEl.classList.toggle('online',ready);$<HTMLButtonElement>('start').disabled=!ready;$('roomStatus').textContent=ready?'Controller siap. Mulai permainan.':connected?'Aktifkan sensor lalu kalibrasi atau pilih touchpad.':'Scan QR dengan kamera HP.';}
  async function updateQR(){
    if(!code)return;try{const base=new URL($<HTMLInputElement>('origin').value);if(!['http:','https:'].includes(base.protocol))throw Error();const url=new URL('/controller',base.origin);url.searchParams.set('room',code);const img=$<HTMLImageElement>('qr');img.src=await QRCode.toDataURL(url.toString(),{width:200,margin:2,color:{dark:'#14251f',light:'#ffffff'}});img.hidden=false;$('qrLoading').hidden=true;const link=$<HTMLAnchorElement>('controllerLink');link.href=url.toString();$('networkHint').textContent=base.protocol==='https:'?'Buka tautan di HP dan izinkan akses sensor gerak.':'HTTP hanya untuk mouse/touchpad; sensor HP mungkin diblokir.';}catch{$('networkHint').textContent='Masukkan URL yang valid, misalnya https://192.168.1.2:8443.';}
  }
  $('qrUpdate').onclick=()=>void updateQR();
  fetch('/api/network').then(r=>r.json()).then(data=>{const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);$<HTMLInputElement>('origin').value=data.publicOrigin|| (local&&data.addresses.length?location.protocol+'//'+data.addresses[0]+':'+data.port:location.origin);void updateQR();}).catch(()=>{$<HTMLInputElement>('origin').value=location.origin;void updateQR();});
  socket.on('connect',()=>{socket.emit('room:create',(res:{ok:boolean;code:string})=>{if(res.ok){code=res.code;$('roomCode').textContent=code;void updateQR();sendState();}});});
  socket.on('disconnect',()=>{ready=false;connected=false;status();$('roomCode').textContent='------';$('networkHint').textContent='Server terputus. Menunggu penyambungan ulang…';if(mode==='phone'&&stats.phase==='playing')toast('HP TERPUTUS');});
  socket.on('player:connection',(p:{connected:boolean;ready:boolean})=>{connected=p.connected;ready=p.ready;status();if(stats.phase==='playing'&&mode==='phone'&&!ready)toast('KALIBRASI ULANG HP');});
  socket.on('player:aim',(p:Point)=>{if(stats.phase==='playing'&&mode==='phone'&&ready)setAim(p);});
  socket.on('player:fire',(p:Point)=>{if(mode==='phone'&&ready)fire(p);});
  socket.on('player:reload',()=>{if(mode==='phone'&&ready)reload();});
  socket.connect();status();draw();
}

function controller(){
  const room=new URLSearchParams(location.search).get('room')||'';
  app.classList.add('controller-app');
  app.innerHTML=`<header class="controller-head">${brand}<span id="mobileConnection" class="connection"><i></i> Offline</span></header>
  <section class="controller-content">
    <div class="controller-left"><div class="panel join"><label for="joinCode">KODE ROOM</label><div class="origin-row"><input id="joinCode" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" value="${/^\d{6}$/.test(room)?room:''}" placeholder="000000"><button id="join" class="secondary">Hubungkan</button></div><p id="mobileStatus" class="hint" aria-live="polite">Hubungkan HP ke room pada layar game.</p></div>
    <div class="panel control-config"><h2>Kontrol bidikan</h2><button id="sensor" class="primary">Aktifkan sensor</button><p id="sensorStatus" class="hint">Arahkan bagian belakang HP ke tengah TV, kemudian tekan RECENTER.</p><button id="touchMode" class="secondary wide">Gunakan touchpad</button><div class="sensitivity"><label for="sensitivity">Sensitivitas <b id="sensitivityLabel">1.0×</b></label><input id="sensitivity" type="range" min="0.5" max="2" step="0.1" value="1"></div><label class="check"><input id="shake" type="checkbox"> Goyang untuk reload (opsional)</label><div id="touchpad" class="touchpad hidden"><span>Geser untuk membidik</span><i id="padDot"></i></div></div></div>
    <div class="panel controller-right"><div class="mobile-stats"><div><span>AMUNISI</span><strong id="mobileAmmo">6 / 6</strong></div><div><span>SKOR</span><strong id="mobileScore">0</strong></div><div><span>WAKTU</span><strong id="mobileTimer">02:00</strong></div></div><div class="fire-area"><button id="fire" class="fire" disabled><span class="fire-target">⊕</span>FIRE</button></div><div class="controller-buttons"><button id="reload" class="secondary" disabled>↻ RELOAD</button><button id="recenter" class="secondary" disabled>⊕ RECENTER</button></div><p id="roundStatus" class="hint">Menunggu permainan dimulai.</p></div>
  </section><footer class="controller-note">Pegang HP dengan aman. Satu controller per room.</footer>`;
  const motion=new MotionAim();let joined=false,calibrated=false,sensorOn=false,mode:'sensor'|'touch'='sensor',point:Point={...CENTER},lastSample=0,lastSend=0,lastShake=0,activeCode='',stats=initialStats();
  let token=sessionStorage.getItem('duck-token') || Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');sessionStorage.setItem('duck-token',token);
  function setStatus(s:string){$('mobileStatus').textContent=s;}
  function refresh(){app.classList.toggle('playing',stats.phase==='playing');const c=$('mobileConnection');c.innerHTML='<i></i> '+(joined?'Terhubung':'Offline');c.classList.toggle('online',joined);$<HTMLButtonElement>('fire').disabled=!(joined&&calibrated&&stats.phase==='playing'&&!stats.reloading&&stats.ammo>0);$<HTMLButtonElement>('reload').disabled=!(joined&&calibrated&&stats.phase==='playing'&&!stats.reloading&&stats.ammo<CAPACITY);$<HTMLButtonElement>('recenter').disabled=!joined||!(mode==='touch'||sensorOn);
    $('mobileAmmo').textContent=stats.ammo+' / '+CAPACITY;$('mobileScore').textContent=String(stats.score);$('mobileTimer').textContent=formatTime(stats.remaining);$('roundStatus').textContent=stats.reloading?'Mengisi amunisi…':stats.phase==='playing'?(calibrated?'Bidik bebek pada layar TV.':'Kalibrasi ulang sebelum bermain.'):stats.phase==='finished'?'Ronde selesai. Lihat hasil pada TV.':'Menunggu host memulai permainan.';}
  function emitReady(){if(joined)socket.emit('player:ready',calibrated);refresh();}
  function join(code:string){if(!/^\d{6}$/.test(code)){setStatus('Masukkan kode room 6 digit.');return;}if(!socket.connected){activeCode=code;socket.connect();return;}if(joined&&activeCode!==code){setStatus('Muat ulang halaman untuk berganti room.');return;}activeCode=code;setStatus('Menghubungkan…');socket.emit('player:join',{code,token},(res:{ok:boolean;error?:string;stats?:Stats})=>{joined=res.ok;if(res.ok){stats=res.stats||initialStats();setStatus('Room '+code+' terhubung.');emitReady();}else{setStatus(res.error||'Gagal terhubung.');refresh();}});}
  socket.on('connect',()=>{if(activeCode)join(activeCode);});
  socket.on('disconnect',()=>{joined=false;setStatus('Koneksi terputus. Menyambungkan kembali…');refresh();});
  socket.on('room:closed',()=>{joined=false;activeCode='';stats=initialStats();setStatus('Room ditutup. Muat ulang halaman dan scan QR baru.');refresh();});
  socket.on('game:state',(s:Stats)=>{const starting=stats.phase!=='playing'&&s.phase==='playing';stats=s;refresh();if(starting)window.scrollTo({top:0,behavior:'instant'});});
  $('join').onclick=()=>join($<HTMLInputElement>('joinCode').value.trim());
  if(/^\d{6}$/.test(room)){activeCode=room;socket.connect();}
  function sendAim(now=performance.now()){if(joined&&calibrated&&now-lastSend>=30){lastSend=now;socket.volatile.emit('player:aim',point);}}
  function angle(){return screen.orientation?.angle ?? Number((window as unknown as {orientation?:number}).orientation||0);}
  function orientation(e:DeviceOrientationEvent){
    if(mode!=='sensor'||e.alpha===null||e.beta===null||e.gamma===null||![e.alpha,e.beta,e.gamma].every(Number.isFinite))return;
    const now=performance.now();const first=(!lastSample||now-lastSample>1000);lastSample=now;
    point=motion.update({alpha:e.alpha,beta:e.beta,gamma:e.gamma},angle(),now);
    if(first)$('sensorStatus').textContent=calibrated?'Sensor aktif.':'Sensor aktif. Arahkan HP ke tengah TV lalu tekan RECENTER.';
    sendAim(now);
  }
  function onMotion(e:DeviceMotionEvent){if(mode!=='sensor'||!calibrated||!joined||!$<HTMLInputElement>('shake').checked||stats.phase!=='playing')return;const now=performance.now();if(shakeMagnitude(e.acceleration)>17&&now-lastShake>1200){lastShake=now;socket.emit('player:reload');}}
  $('sensor').onclick=async()=>{
    if(!window.isSecureContext){$('sensorStatus').textContent='Sensor membutuhkan HTTPS tepercaya. Gunakan touchpad atau perbaiki HTTPS.';return;}
    if(!('DeviceOrientationEvent' in window)){$('sensorStatus').textContent='Sensor orientasi tidak tersedia. Gunakan touchpad.';return;}
    try{
      const orientationAPI=DeviceOrientationEvent as unknown as {requestPermission?:()=>Promise<string>};
      const motionAPI=window.DeviceMotionEvent as unknown as {requestPermission?:()=>Promise<string>}|undefined;
      // Invoke both in the same user activation, before awaiting either.
      const requests=[orientationAPI.requestPermission?.()||Promise.resolve('granted'),motionAPI?.requestPermission?.()||Promise.resolve('granted')];
      const [o,m]=await Promise.allSettled(requests);if(o.status!=='fulfilled'||o.value!=='granted')throw Error('Izin orientasi ditolak');
      mode='sensor';calibrated=false;sensorOn=true;motion.invalidate();lastSample=0;$('touchpad').classList.add('hidden');$('sensorStatus').textContent='Menunggu data sensor…';emitReady();
      window.addEventListener('deviceorientation',orientation);if(m.status==='fulfilled'&&m.value==='granted')window.addEventListener('devicemotion',onMotion);else{$<HTMLInputElement>('shake').checked=false;$<HTMLInputElement>('shake').disabled=true;}
      setTimeout(()=>{if(mode==='sensor'&&!lastSample)$('sensorStatus').textContent='Tidak ada data sensor. Periksa izin browser atau gunakan touchpad.';},2000);
    }catch(e){$('sensorStatus').textContent='Izin sensor tidak diberikan. Coba lagi atau gunakan touchpad.';}
  };
  $('recenter').onclick=()=>{if(mode==='sensor'&&(!lastSample||performance.now()-lastSample>1500||!motion.recenter())){$('sensorStatus').textContent='Belum ada data sensor yang valid.';return;}point={...CENTER};calibrated=true;$('sensorStatus').textContent=mode==='sensor'?'Terkalibrasi. Jika bidikan bergeser, tekan RECENTER lagi.':'Touchpad aktif.';updatePad();emitReady();sendAim();};
  function updatePad(){$('padDot').style.left=point.x*100+'%';$('padDot').style.top=point.y*100+'%';}
  $('touchMode').onclick=()=>{mode='touch';sensorOn=false;motion.invalidate();point={...CENTER};calibrated=true;$('touchpad').classList.remove('hidden');$('sensorStatus').textContent='Touchpad aktif. Geser jari pada kotak bidikan.';updatePad();emitReady();sendAim();};
  const pad=$('touchpad');const move=(e:PointerEvent)=>{const b=pad.getBoundingClientRect();point={x:clamp((e.clientX-b.left)/b.width),y:clamp((e.clientY-b.top)/b.height)};updatePad();sendAim();};
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);move(e);};pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))move(e);};
  $<HTMLInputElement>('sensitivity').oninput=e=>{motion.sensitivity=Number((e.target as HTMLInputElement).value);$('sensitivityLabel').textContent=motion.sensitivity.toFixed(1)+'×';};
  $('fire').onpointerdown=e=>{e.preventDefault();if($<HTMLButtonElement>('fire').disabled)return;socket.emit('player:fire',point);navigator.vibrate?.(25);};$('fire').onclick=e=>{if(e.detail===0&&!$<HTMLButtonElement>('fire').disabled)socket.emit('player:fire',point);};
  $('reload').onclick=()=>{if(joined&&calibrated)socket.emit('player:reload');};
  function invalidate(){if(mode==='sensor'){motion.invalidate();lastSample=0;calibrated=false;$('sensorStatus').textContent='Orientasi layar berubah. Bidik tengah TV lalu RECENTER.';emitReady();}}
  screen.orientation?.addEventListener('change',invalidate);window.addEventListener('orientationchange',invalidate);
  // Keep a stale orientation from being considered ready after sensor suspension.
  setInterval(()=>{if(mode==='sensor'&&calibrated&&performance.now()-lastSample>1500){calibrated=false;$('sensorStatus').textContent='Data sensor berhenti. Aktifkan kembali dan RECENTER.';emitReady();}if(mode==='touch')sendAim();},500);
  refresh();
}
