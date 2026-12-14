import { Router } from 'express';
import { db } from '../db/store.ts';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth.ts';
import { evaluateGDParticipantWithGemini, generateGDTopicsWithGemini } from '../services/geminiService.ts';
import { broadcastRoomEnded, broadcastRoomsUpdated } from '../socket/gdSocket.ts';

export const gdRouter = Router();

gdRouter.get('/gd/topics', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const roleLabel = user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;
  const topics = await db.getGDTopics(roleLabel);
  res.json({ topics });
});

gdRouter.post('/gd/topics/generate', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const roleLabel = user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;
    const topics = await generateGDTopicsWithGemini(roleLabel);
    await db.saveGDTopics(topics);
    res.status(201).json({ topics });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate GD topics.' });
  }
});

gdRouter.get('/gd/rooms', requireAuth, async (_req: AuthenticatedRequest, res) => {
  const sessions = await db.listGDSessions();
  res.json({ rooms: sessions });
});

gdRouter.post('/gd/rooms', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { title, topicTitle, topicDescription, preparationPoints, durationMinutes, maxParticipants } = req.body ?? {};
    if (!topicTitle || !String(topicTitle).trim()) {
      res.status(400).json({ error: 'Please select or enter a GD topic to create a room.' });
      return;
    }

    const roleLabel = user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;
    const roomCode = `GD-${Math.floor(1000 + Math.random() * 9000)}`;
    const session = await db.createGDSession({
      id: `gds_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomCode,
      title: String(title || '').trim() || `${roleLabel} GD Room`,
      topicTitle: String(topicTitle).trim(),
      topicDescription: String(topicDescription || '').trim() || 'Collaborative discussion session.',
      preparationPoints: Array.isArray(preparationPoints) ? preparationPoints : [],
      targetRole: roleLabel,
      hostUserId: user.id,
      hostName: user.name,
      status: 'active',
      durationMinutes: Math.min(30, Math.max(5, Number(durationMinutes) || 15)),
      maxParticipants: Math.min(10, Math.max(2, Number(maxParticipants) || 6)),
      participantIds: [user.id],
      chatMessages: [],
      createdAt: new Date().toISOString(),
    });

    await db.upsertGDParticipant({
      id: `gdp_${session.id}_${user.id}`,
      sessionId: session.id,
      userId: user.id,
      userName: user.name,
      joinedAt: new Date().toISOString(),
      contributions: [],
    });

    broadcastRoomsUpdated();
    res.status(201).json({ room: session });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create GD room.' });
  }
});

gdRouter.post('/gd/rooms/:roomId/join', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const session = await db.getGDSessionById(String(req.params.roomId));
  if (!session) {
    res.status(404).json({ error: 'GD room not found.' });
    return;
  }
  if (session.status === 'completed') {
    res.status(400).json({ error: 'This GD session has already ended.' });
    return;
  }
  if (!session.participantIds.includes(user.id) && session.participantIds.length >= session.maxParticipants) {
    res.status(400).json({ error: 'This GD room has reached maximum participant capacity.' });
    return;
  }

  if (!session.participantIds.includes(user.id)) {
    await db.updateGDSession(session.id, {
      participantIds: [...session.participantIds, user.id],
    });
  }

  await db.upsertGDParticipant({
    id: `gdp_${session.id}_${user.id}`,
    sessionId: session.id,
    userId: user.id,
    userName: user.name,
    joinedAt: new Date().toISOString(),
    contributions: [],
  });

  broadcastRoomsUpdated();
  const updated = await db.getGDSessionById(session.id);
  res.json({ room: updated });
});

gdRouter.post('/gd/rooms/:roomId/end', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const roomId = String(req.params.roomId);
    const session = await db.getGDSessionById(roomId);
    if (!session) {
      res.status(404).json({ error: 'GD room not found.' });
      return;
    }

    const extraNotes = Array.isArray(req.body?.contributions)
      ? (req.body.contributions as string[]).filter((s) => typeof s === 'string' && s.trim())
      : [];

    const participants = await db.getGDParticipantsBySession(roomId);
    if (!participants.some((p) => p.userId === user.id)) {
      participants.push({
        id: `gdp_${roomId}_${user.id}`,
        sessionId: roomId,
        userId: user.id,
        userName: user.name,
        joinedAt: new Date().toISOString(),
        contributions: extraNotes,
      });
    }

    const fullContext = session.chatMessages.map((m) => `${m.userName}: ${m.text}`);
    const evaluatedParticipants = [];

    for (const p of participants) {
      const mergedContributions =
        p.userId === user.id ? Array.from(new Set([...p.contributions, ...extraNotes])) : p.contributions;
      const participantChats = session.chatMessages
        .filter((m) => m.userId === p.userId)
        .map((m) => m.text);

      const evaluation =
        p.evaluation ??
        (await evaluateGDParticipantWithGemini({
          topicTitle: session.topicTitle,
          topicDescription: session.topicDescription,
          targetRole: session.targetRole,
          participantName: p.userName,
          contributions: mergedContributions,
          participantChatMessages: participantChats,
          fullRoomChatContext: fullContext,
        }));

      const saved = await db.upsertGDParticipant({
        ...p,
        contributions: mergedContributions,
        leftAt: p.leftAt || new Date().toISOString(),
        evaluation,
      });
      evaluatedParticipants.push(saved);

      await db.addNotification({
        id: `notif_${Date.now()}_${p.userId}`,
        userId: p.userId,
        title: 'GD Individual Evaluation Ready',
        message: `Your GD report for "${session.topicTitle}" scored ${evaluation.overallScore}%.`,
        module: 'gd',
        read: false,
        createdAt: new Date().toISOString(),
      });
    }

    const updatedSession = await db.updateGDSession(roomId, {
      status: 'completed',
      endedAt: new Date().toISOString(),
    });

    broadcastRoomEnded(roomId);

    const myParticipant = evaluatedParticipants.find((p) => p.userId === user.id) ?? null;
    res.json({
      room: updatedSession,
      myEvaluation: myParticipant,
      participants: evaluatedParticipants,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to end and evaluate GD session.' });
  }
});

gdRouter.get('/gd/history', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const participations = await db.getGDParticipantsByUser(user.id);
  const sessions = await db.listGDSessions();

  const history = participations.map((p) => {
    const sess = sessions.find((s) => s.id === p.sessionId);
    return {
      participant: p,
      session: sess || null,
    };
  });
  res.json({ history });
});

gdRouter.get('/gd/:sessionId', requireAuth, async (req: AuthenticatedRequest, res) => {
  const sessionId = String(req.params.sessionId);
  const session = await db.getGDSessionById(sessionId);
  if (!session) {
    res.status(404).json({ error: 'GD session not found.' });
    return;
  }
  const participants = await db.getGDParticipantsBySession(sessionId);
  const myParticipant = participants.find((p) => p.userId === req.user!.id) ?? null;
  res.json({ session, participants, myParticipant });
});
