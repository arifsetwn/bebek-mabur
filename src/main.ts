import '@fontsource-variable/epilogue/index.css';
import './style.css';
import { io } from 'socket.io-client';
const socket = io({ autoConnect: false });
if (location.pathname === '/controller') {
  void import('./controller/controller').then(({ controller }) =>
    controller(socket),
  );
} else {
  void import('./game/host').then(({ host }) => host(socket));
}
