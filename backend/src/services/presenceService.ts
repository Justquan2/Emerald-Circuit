type PresenceStatus = 'online' | 'in_lobby' | 'in_game' | 'offline';

interface PresenceEntry {
  userId: string;
  status: PresenceStatus;
  socketId: string;
  lastSeen: Date;
}

const presenceMap = new Map<string, PresenceEntry>();

export function setPresence(userId: string, socketId: string, status: PresenceStatus): void {
  presenceMap.set(userId, { userId, socketId, status, lastSeen: new Date() });
}

export function removePresence(socketId: string): string | null {
  for (const [userId, entry] of presenceMap.entries()) {
    if (entry.socketId === socketId) {
      presenceMap.delete(userId);
      return userId;
    }
  }
  return null;
}

export function getPresence(userId: string): PresenceEntry | null {
  return presenceMap.get(userId) ?? null;
}

export function getAllPresence(): PresenceEntry[] {
  return Array.from(presenceMap.values());
}

export function updateStatus(userId: string, status: PresenceStatus): void {
  const entry = presenceMap.get(userId);
  if (entry) {
    entry.status = status;
    entry.lastSeen = new Date();
  }
}
