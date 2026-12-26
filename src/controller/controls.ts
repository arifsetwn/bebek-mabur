import type { Socket } from 'socket.io-client';
import { app, $ } from '../ui';
import { clamp } from '../shared';
import type { RemoteState } from './state';
import { updatePad } from './view';
export function bindControls(
  state: RemoteState,
  socket: Socket,
  refresh: () => void,
  sendAim: () => void,
) {
  const start = $<HTMLButtonElement>('remoteStart');
  start.onclick = () => {
    if (
      start.disabled ||
      !state.joined ||
      !state.calibrated ||
      !socket.connected
    )
      return;
    start.disabled = true;
    socket.emit('player:start');
    // Recover if the host misses the request before sending its countdown.
    window.setTimeout(() => {
      if (start.disabled && !start.hidden) refresh();
    }, 4000);
  };
  const left = $<HTMLInputElement>('lefty');
  left.onchange = () => app.classList.toggle('lefty', left.checked);
  $('options').onclick = () => {
    state.editing = true;
    refresh();
  };
  $('resume').onclick = () => {
    state.editing = false;
    refresh();
  };
  const hold = $('hold');
  let timer = 0;
  function cancel() {
    clearTimeout(timer);
    hold.classList.remove('holding');
  }
  hold.oncontextmenu = (e) => e.preventDefault();
  hold.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    cancel();
    hold.setPointerCapture(e.pointerId);
    hold.classList.add('holding');
    timer = window.setTimeout(() => {
      cancel();
      if (
        state.joined &&
        state.mode === 'sensor' &&
        app.classList.contains('playing')
      )
        $('recenter').click();
    }, 650);
  };
  hold.onlostpointercapture = hold.onpointercancel = hold.onpointerup = cancel;
  const pad = $('touchpad');
  const move = (e: PointerEvent) => {
    const b = pad.getBoundingClientRect();
    state.point = {
      x: clamp((e.clientX - b.left) / b.width),
      y: clamp((e.clientY - b.top) / b.height),
    };
    updatePad(state);
    sendAim();
  };
  pad.onpointerdown = (e) => {
    pad.setPointerCapture(e.pointerId);
    move(e);
  };
  pad.onpointermove = (e) => {
    if (pad.hasPointerCapture(e.pointerId)) move(e);
  };
  $('fire').onpointerdown = (e) => {
    e.preventDefault();
    if (e.button !== 0 || $<HTMLButtonElement>('fire').disabled) return;
    socket.emit('player:fire', state.point);
    navigator.vibrate?.(25);
  };
  $('fire').onclick = (e) => {
    if (e.detail === 0 && !$<HTMLButtonElement>('fire').disabled)
      socket.emit('player:fire', state.point);
  };
  $('reload').onclick = () => {
    if (state.joined && state.calibrated) socket.emit('player:reload');
  };
}
