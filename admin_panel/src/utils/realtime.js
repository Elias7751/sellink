import { io } from 'socket.io-client';
import api from '../api/axios';

let socketInstance = null;
let currentToken = null;

function getSocketOrigin() {
    try {
        return new URL(api.defaults.baseURL || window.location.origin).origin;
    } catch {
        return window.location.origin;
    }
}

export function getAdminSocket() {
    const token = localStorage.getItem('adminToken');
    if (!token) {
        disconnectAdminSocket();
        return null;
    }

    if (socketInstance && currentToken === token) {
        return socketInstance;
    }

    disconnectAdminSocket();
    currentToken = token;
    socketInstance = io(getSocketOrigin(), {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 2000
    });

    return socketInstance;
}

export function disconnectAdminSocket() {
    if (socketInstance) {
        socketInstance.disconnect();
        socketInstance = null;
        currentToken = null;
    }
}
