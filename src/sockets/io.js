import { SocketEvent } from '../config/constants.js';
import { listPresence, removePresence } from './presence.js';

/**
 * Handle to the Socket.io server so REST services can broadcast after a successful DB write.
 * Every helper is a no-op until initSockets() runs (for example in unit tests without sockets).
 */
let io = null;

export function setIo(instance) {
  io = instance;
}

export const projectRoom = (projectId) => `project:${projectId}`;
export const workspaceRoom = (workspaceId) => `workspace:${workspaceId}`;
export const userRoom = (userId) => `user:${userId}`;

export function emitToProject(projectId, event, payload) {
  io?.to(projectRoom(String(projectId))).emit(event, payload);
}

export function emitToWorkspace(workspaceId, event, payload) {
  io?.to(workspaceRoom(String(workspaceId))).emit(event, payload);
}

export function emitToUser(userId, event, payload) {
  io?.to(userRoom(userId)).emit(event, payload);
}

/**
 * Stops live updates for someone who just lost access. Room membership is only checked when a
 * socket joins, so without this a removed member would keep receiving the workspace's events.
 */
export function evictFromWorkspace(userId, workspaceId, projectIds) {
  for (const socketId of [...(io?.sockets.adapter.rooms.get(userRoom(userId)) ?? [])]) {
    const socket = io.sockets.sockets.get(socketId);
    if (!socket) continue;
    socket.leave(workspaceRoom(workspaceId));
    const { projectId } = socket.data;
    if (!projectIds.includes(projectId)) continue;
    socket.leave(projectRoom(projectId));
    socket.data.projectId = null;
    removePresence(projectId, userId, socketId);
    emitToProject(projectId, SocketEvent.PRESENCE, { projectId, users: listPresence(projectId) });
  }
}
