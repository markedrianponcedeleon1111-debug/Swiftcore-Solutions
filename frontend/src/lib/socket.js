import { io } from 'socket.io-client';
import { getAccessToken } from './api';

let socket;

// The socket server URL is the API URL with /api stripped, since
// socket.io attaches to the same HTTP server, not a separate path.
function getSocketUrl() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
  return apiUrl.replace(/\/api\/?$/, '');
}

// One shared connection for the whole app — created lazily on first use
// so it's never opened for visitors who aren't logged in.
export function getSocket() {
  if (!socket) {
    socket = io(getSocketUrl(), {
      withCredentials: true,
      auth: { token: getAccessToken() },
      autoConnect: false,
    });
  }
  socket.auth = { token: getAccessToken() };
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
  }
}
