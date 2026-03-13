import { io, Socket } from 'socket.io-client'
import { useAuthStore } from '../store/authStore'

let socket: Socket | null = null

export function getSocket(): Socket {
  if (!socket) {
    const token = useAuthStore.getState().token
    socket = io({ auth: { token }, transports: ['websocket', 'polling'] })
  }
  return socket
}

export function disconnectSocket() {
  socket?.disconnect()
  socket = null
}
