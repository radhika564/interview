import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { db } from '../db/store.ts';

export interface LiveParticipantInfo {
  socketId: string;
  userId: string;
  userName: string;
  micOn: boolean;
  camOn: boolean;
}

const roomPresence = new Map<string, Map<string, LiveParticipantInfo>>();

function getRoomParticipants(roomId: string): LiveParticipantInfo[] {
  const roomMap = roomPresence.get(roomId);
  return roomMap ? Array.from(roomMap.values()) : [];
}

let ioInstance: Server | null = null;

export function broadcastRoomsUpdated() {
  ioInstance?.emit('gd:rooms-updated');
}

export function broadcastRoomEnded(roomId: string) {
  ioInstance?.to(roomId).emit('gd:session-ended', { roomId });
  ioInstance?.emit('gd:rooms-updated');
}

export function attachGDSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: { origin: '*' },
    path: '/socket.io',
  });
  ioInstance = io;

  io.on('connection', (socket) => {
    let activeRoomId: string | null = null;
    let activeUserId: string | null = null;

    socket.on(
      'gd:join-room',
      async (payload: { roomId: string; userId: string; userName: string; micOn?: boolean; camOn?: boolean }) => {
        const { roomId, userId, userName, micOn = false, camOn = false } = payload;
        if (!roomId || !userId) return;

        activeRoomId = roomId;
        activeUserId = userId;
        socket.join(roomId);

        if (!roomPresence.has(roomId)) {
          roomPresence.set(roomId, new Map());
        }
        const roomMap = roomPresence.get(roomId)!;

        // Deduplicate stale socket if user reconnected
        for (const [sid, p] of roomMap.entries()) {
          if (p.userId === userId && sid !== socket.id) {
            roomMap.delete(sid);
          }
        }

        const participantInfo: LiveParticipantInfo = {
          socketId: socket.id,
          userId,
          userName,
          micOn,
          camOn,
        };
        roomMap.set(socket.id, participantInfo);

        await db.upsertGDParticipant({
          id: `gdp_${roomId}_${userId}`,
          sessionId: roomId,
          userId,
          userName,
          joinedAt: new Date().toISOString(),
          contributions: [],
        });

        const session = await db.getGDSessionById(roomId);
        if (session && !session.participantIds.includes(userId)) {
          await db.updateGDSession(roomId, {
            participantIds: [...session.participantIds, userId],
          });
        }

        const participants = getRoomParticipants(roomId);
        socket.emit('gd:room-state', {
          roomId,
          participants,
          chatMessages: session?.chatMessages ?? [],
        });

        socket.to(roomId).emit('gd:participant-joined', {
          participant: participantInfo,
          participants,
        });
        io.emit('gd:rooms-updated');
      },
    );

    socket.on('gd:media-state', (payload: { roomId: string; micOn: boolean; camOn: boolean }) => {
      const roomMap = roomPresence.get(payload.roomId);
      const entry = roomMap?.get(socket.id);
      if (entry) {
        entry.micOn = payload.micOn;
        entry.camOn = payload.camOn;
        io.to(payload.roomId).emit('gd:participants-sync', getRoomParticipants(payload.roomId));
      }
    });

    socket.on(
      'gd:chat-message',
      async (payload: { id?: string; roomId: string; userId: string; userName: string; text: string }) => {
        if (!payload.roomId || !payload.text?.trim()) return;
        const msg = {
          id: payload.id || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          userId: payload.userId,
          userName: payload.userName,
          text: payload.text.trim(),
          timestamp: new Date().toISOString(),
        };
        await db.appendGDChatMessage(payload.roomId, msg);
        io.to(payload.roomId).emit('gd:chat-message', msg);
      },
    );

    socket.on(
      'gd:log-contribution',
      async (payload: { roomId: string; userId: string; userName: string; point: string }) => {
        if (!payload.roomId || !payload.userId || !payload.point?.trim()) return;
        const existing = await db.getGDParticipantsBySession(payload.roomId);
        const me = existing.find((p) => p.userId === payload.userId);
        const contributions = [...(me?.contributions ?? []), payload.point.trim()];
        await db.upsertGDParticipant({
          id: me?.id || `gdp_${payload.roomId}_${payload.userId}`,
          sessionId: payload.roomId,
          userId: payload.userId,
          userName: payload.userName,
          joinedAt: me?.joinedAt || new Date().toISOString(),
          contributions,
          evaluation: me?.evaluation,
        });
      },
    );

    // WebRTC peer signaling
    socket.on('gd:webrtc-offer', (payload: { targetSocketId: string; offer: unknown }) => {
      io.to(payload.targetSocketId).emit('gd:webrtc-offer', {
        fromSocketId: socket.id,
        offer: payload.offer,
      });
    });

    socket.on('gd:webrtc-answer', (payload: { targetSocketId: string; answer: unknown }) => {
      io.to(payload.targetSocketId).emit('gd:webrtc-answer', {
        fromSocketId: socket.id,
        answer: payload.answer,
      });
    });

    socket.on('gd:webrtc-ice', (payload: { targetSocketId: string; candidate: unknown }) => {
      io.to(payload.targetSocketId).emit('gd:webrtc-ice', {
        fromSocketId: socket.id,
        candidate: payload.candidate,
      });
    });

    const handleLeave = () => {
      if (!activeRoomId) return;
      const roomMap = roomPresence.get(activeRoomId);
      if (roomMap) {
        roomMap.delete(socket.id);
        io.to(activeRoomId).emit('gd:participant-left', {
          socketId: socket.id,
          userId: activeUserId,
          participants: getRoomParticipants(activeRoomId),
        });
        io.emit('gd:rooms-updated');
      }
      socket.leave(activeRoomId);
      activeRoomId = null;
    };

    socket.on('gd:leave-room', handleLeave);
    socket.on('disconnect', handleLeave);
  });

  return io;
}
