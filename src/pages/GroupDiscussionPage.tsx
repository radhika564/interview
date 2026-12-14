import {
  Clock,
  FileDown,
  LogOut,
  Mic,
  MicOff,
  PhoneOff,
  Plus,
  RefreshCw,
  Send,
  Users,
  Video,
  VideoOff,
} from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { api, downloadPdfReport } from '../services/api';
import type {
  GDChatMessage,
  GDParticipantRecord,
  GDSessionRecord,
  GDTopic,
  SafeUser,
} from '../types';
import { formatShortDate, formatTimeRemaining } from '../utils/formatters';

interface LiveParticipant {
  socketId: string;
  userId: string;
  userName: string;
  micOn: boolean;
  camOn: boolean;
}

interface GroupDiscussionPageProps {
  user: SafeUser;
}

function RemoteVideoTile({
  participant,
  stream,
}: {
  participant: LiveParticipant;
  stream?: MediaStream;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="relative bg-slate-900 rounded-xl overflow-hidden aspect-video border border-slate-800 flex items-center justify-center">
      {stream && participant.camOn ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center justify-center text-slate-300">
          <div className="w-12 h-12 rounded-full bg-indigo-600/30 border border-indigo-400/50 flex items-center justify-center text-base font-bold text-white">
            {participant.userName.charAt(0).toUpperCase()}
          </div>
          <span className="mt-2 text-xs text-slate-400">
            {participant.camOn ? 'Connecting video...' : 'Camera off'}
          </span>
        </div>
      )}
      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between px-2.5 py-1 rounded-md bg-slate-950/75 text-white text-xs">
        <span className="truncate font-medium">{participant.userName}</span>
        <span className="shrink-0 ml-2 text-slate-300">
          {participant.micOn ? <Mic className="w-3.5 h-3.5 text-emerald-400" /> : <MicOff className="w-3.5 h-3.5 text-rose-400" />}
        </span>
      </div>
    </div>
  );
}

export function GroupDiscussionPage({ user }: GroupDiscussionPageProps) {
  const [topics, setTopics] = useState<GDTopic[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<GDTopic | null>(null);
  const [rooms, setRooms] = useState<GDSessionRecord[]>([]);
  const [history, setHistory] = useState<Array<{ participant: GDParticipantRecord; session: GDSessionRecord | null }>>([]);

  const [roomTitle, setRoomTitle] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(15);

  const [activeRoom, setActiveRoom] = useState<GDSessionRecord | null>(null);
  const [participants, setParticipants] = useState<LiveParticipant[]>([]);
  const [chatMessages, setChatMessages] = useState<GDChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [spokenNoteInput, setSpokenNoteInput] = useState('');
  const [loggedContributions, setLoggedContributions] = useState<string[]>([]);
  const [remainingSeconds, setRemainingSeconds] = useState(900);

  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  const [evaluatedReport, setEvaluatedReport] = useState<{
    session: GDSessionRecord;
    participant: GDParticipantRecord;
  } | null>(null);

  const [loadingTopics, setLoadingTopics] = useState(false);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [endingRoom, setEndingRoom] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());

  const roleLabel =
    user.targetRole === 'Other' && user.customRole ? user.customRole : user.targetRole;

  const refreshLobby = async () => {
    try {
      const [topicsRes, roomsRes, histRes] = await Promise.all([
        api.getGDTopics(),
        api.getGDRooms(),
        api.getGDHistory(),
      ]);
      setTopics(topicsRes.topics);
      if (!selectedTopic && topicsRes.topics.length > 0) {
        setSelectedTopic(topicsRes.topics[0]);
      }
      setRooms(roomsRes.rooms);
      setHistory(histRes.history);
    } catch {
      // ignore initial error
    }
  };

  useEffect(() => {
    refreshLobby();
    const lobbySocket = io({ path: '/socket.io' });
    lobbySocket.on('gd:rooms-updated', () => {
      api.getGDRooms().then((r) => setRooms(r.rooms)).catch(() => {});
    });
    return () => {
      lobbySocket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.targetRole]);

  // Countdown timer inside active GD room
  useEffect(() => {
    if (!activeRoom) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeRoom]);

  // Cleanup WebRTC and local media tracks
  const teardownMediaAndSocket = () => {
    peersRef.current.forEach((pc) => pc.close());
    peersRef.current.clear();
    setRemoteStreams({});
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (socketRef.current) {
      socketRef.current.emit('gd:leave-room');
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    setMicOn(false);
    setCamOn(false);
  };

  useEffect(() => {
    return () => {
      teardownMediaAndSocket();
    };
  }, []);

  const createPeerConnection = (targetSocketId: string, socket: Socket, initiator: boolean) => {
    if (peersRef.current.has(targetSocketId)) {
      return peersRef.current.get(targetSocketId)!;
    }
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    pc.ontrack = (event) => {
      const [stream] = event.streams;
      if (stream) {
        setRemoteStreams((prev) => ({ ...prev, [targetSocketId]: stream }));
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('gd:webrtc-ice', { targetSocketId, candidate: event.candidate });
      }
    };

    if (initiator) {
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer).then(() => offer))
        .then((offer) => {
          socket.emit('gd:webrtc-offer', { targetSocketId, offer });
        })
        .catch(() => {});
    }

    peersRef.current.set(targetSocketId, pc);
    return pc;
  };

  const enterRoom = async (room: GDSessionRecord) => {
    setError(null);
    setEvaluatedReport(null);
    setMediaNotice(null);
    teardownMediaAndSocket();

    // Attempt camera/mic politely; degrade gracefully to chat + audio-optional mode if unavailable
    let initialMic = false;
    let initialCam = false;
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        localStreamRef.current = stream;
        initialMic = true;
        initialCam = true;
        setMicOn(true);
        setCamOn(true);
      } catch {
        setMediaNotice('Camera/microphone access unavailable or denied. You can still participate via live chat and contribution notes.');
      }
    }

    setActiveRoom(room);
    setChatMessages(room.chatMessages || []);
    setLoggedContributions([]);
    setRemainingSeconds(room.durationMinutes * 60);

    const socket = io({ path: '/socket.io' });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('gd:join-room', {
        roomId: room.id,
        userId: user.id,
        userName: user.name,
        micOn: initialMic,
        camOn: initialCam,
      });
    });

    socket.on('gd:room-state', (state: { participants: LiveParticipant[]; chatMessages: GDChatMessage[] }) => {
      setParticipants(state.participants);
      setChatMessages(state.chatMessages);
      state.participants.forEach((p) => {
        if (p.socketId !== socket.id) {
          createPeerConnection(p.socketId, socket, true);
        }
      });
    });

    socket.on('gd:participant-joined', (payload: { participant: LiveParticipant; participants: LiveParticipant[] }) => {
      setParticipants(payload.participants);
      if (payload.participant.socketId !== socket.id) {
        createPeerConnection(payload.participant.socketId, socket, false);
      }
    });

    socket.on('gd:participants-sync', (list: LiveParticipant[]) => {
      setParticipants(list);
    });

    socket.on('gd:participant-left', (payload: { socketId: string; participants: LiveParticipant[] }) => {
      setParticipants(payload.participants);
      const pc = peersRef.current.get(payload.socketId);
      if (pc) {
        pc.close();
        peersRef.current.delete(payload.socketId);
      }
      setRemoteStreams((prev) => {
        const next = { ...prev };
        delete next[payload.socketId];
        return next;
      });
    });

    socket.on('gd:chat-message', (msg: GDChatMessage) => {
      setChatMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    });

    socket.on('gd:webrtc-offer', async (payload: { fromSocketId: string; offer: RTCSessionDescriptionInit }) => {
      const pc = createPeerConnection(payload.fromSocketId, socket, false);
      await pc.setRemoteDescription(new RTCSessionDescription(payload.offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('gd:webrtc-answer', { targetSocketId: payload.fromSocketId, answer });
    });

    socket.on('gd:webrtc-answer', async (payload: { fromSocketId: string; answer: RTCSessionDescriptionInit }) => {
      const pc = peersRef.current.get(payload.fromSocketId);
      if (pc) {
        await pc.setRemoteDescription(new RTCSessionDescription(payload.answer));
      }
    });

    socket.on('gd:webrtc-ice', async (payload: { fromSocketId: string; candidate: RTCIceCandidateInit }) => {
      const pc = peersRef.current.get(payload.fromSocketId);
      if (pc && payload.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(payload.candidate)).catch(() => {});
      }
    });

    socket.on('gd:session-ended', async () => {
      const res = await api.getGDSession(room.id).catch(() => null);
      teardownMediaAndSocket();
      setActiveRoom(null);
      if (res?.session && res?.myParticipant) {
        setEvaluatedReport({ session: res.session, participant: res.myParticipant });
      }
      refreshLobby();
    });
  };

  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [activeRoom, camOn]);

  const toggleMic = async () => {
    if (!activeRoom || !socketRef.current) return;
    if (!localStreamRef.current && navigator.mediaDevices?.getUserMedia) {
      try {
        localStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true, video: camOn });
      } catch {
        setMediaNotice('Microphone permission unavailable in this browser session.');
        return;
      }
    }
    const nextMic = !micOn;
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = nextMic;
    });
    setMicOn(nextMic);
    socketRef.current.emit('gd:media-state', { roomId: activeRoom.id, micOn: nextMic, camOn });
  };

  const toggleCam = async () => {
    if (!activeRoom || !socketRef.current) return;
    if (!localStreamRef.current && navigator.mediaDevices?.getUserMedia) {
      try {
        localStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: micOn, video: true });
      } catch {
        setMediaNotice('Camera permission unavailable in this browser session.');
        return;
      }
    }
    const nextCam = !camOn;
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = nextCam;
    });
    setCamOn(nextCam);
    socketRef.current.emit('gd:media-state', { roomId: activeRoom.id, micOn, camOn: nextCam });
  };

  const handleGenerateTopics = async () => {
    setLoadingTopics(true);
    setError(null);
    try {
      const res = await api.generateGDTopics();
      setTopics(res.topics);
      if (res.topics.length > 0) setSelectedTopic(res.topics[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate AI topics.');
    } finally {
      setLoadingTopics(false);
    }
  };

  const handleCreateRoom = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedTopic) {
      setError('Select a GD topic before creating a room.');
      return;
    }
    setCreatingRoom(true);
    setError(null);
    try {
      const res = await api.createGDRoom({
        title: roomTitle.trim() || `${roleLabel} Peer GD`,
        topicTitle: selectedTopic.title,
        topicDescription: selectedTopic.description,
        preparationPoints: selectedTopic.preparationPoints,
        durationMinutes,
        maxParticipants: 6,
      });
      setRoomTitle('');
      await enterRoom(res.room);
      refreshLobby();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create GD room.');
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleJoinExisting = async (roomId: string) => {
    setError(null);
    try {
      const res = await api.joinGDRoom(roomId);
      await enterRoom(res.room);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join room.');
    }
  };

  const handleSendChat = (e: FormEvent) => {
    e.preventDefault();
    if (!activeRoom || !socketRef.current || !chatInput.trim()) return;
    socketRef.current.emit('gd:chat-message', {
      roomId: activeRoom.id,
      userId: user.id,
      userName: user.name,
      text: chatInput.trim(),
    });
    setChatInput('');
  };

  const handleLogSpokenPoint = (e: FormEvent) => {
    e.preventDefault();
    if (!activeRoom || !socketRef.current || !spokenNoteInput.trim()) return;
    const point = spokenNoteInput.trim();
    socketRef.current.emit('gd:log-contribution', {
      roomId: activeRoom.id,
      userId: user.id,
      userName: user.name,
      point,
    });
    setLoggedContributions((prev) => [...prev, point]);
    setSpokenNoteInput('');
  };

  const handleLeaveRoom = () => {
    teardownMediaAndSocket();
    setActiveRoom(null);
    refreshLobby();
  };

  const handleEndDiscussion = async () => {
    if (!activeRoom) return;
    setEndingRoom(true);
    setError(null);
    try {
      const res = await api.endGDRoom(activeRoom.id, loggedContributions);
      teardownMediaAndSocket();
      setActiveRoom(null);
      if (res.myEvaluation) {
        setEvaluatedReport({ session: res.room, participant: res.myEvaluation });
      }
      refreshLobby();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to end and evaluate discussion.');
    } finally {
      setEndingRoom(false);
    }
  };

  // Live Collaborative Room View
  if (activeRoom) {
    const remoteParticipants = participants.filter((p) => p.userId !== user.id);

    return (
      <div className="space-y-6">
        {error && (
          <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}

        {/* Room Header & Controls */}
        <section className="bg-slate-900 text-white rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="text-xs text-indigo-300">
              Room {activeRoom.roomCode} · {participants.length} live participant{participants.length === 1 ? '' : 's'}
            </div>
            <h2 className="text-lg font-semibold text-white mt-0.5">{activeRoom.topicTitle}</h2>
            <p className="text-xs text-slate-300 mt-1">{activeRoom.topicDescription}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 font-mono text-sm font-semibold tabular-nums">
              <Clock className="w-4 h-4 text-indigo-300" aria-hidden="true" />
              <span>{formatTimeRemaining(remainingSeconds)}</span>
            </div>

            <button
              type="button"
              onClick={toggleMic}
              aria-label={micOn ? 'Turn microphone off' : 'Turn microphone on'}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors ${
                micOn ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-rose-600 text-white hover:bg-rose-700'
              }`}
            >
              {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              <span>{micOn ? 'Mic On' : 'Mic Off'}</span>
            </button>

            <button
              type="button"
              onClick={toggleCam}
              aria-label={camOn ? 'Turn camera off' : 'Turn camera on'}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors ${
                camOn ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-rose-600 text-white hover:bg-rose-700'
              }`}
            >
              {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
              <span>{camOn ? 'Cam On' : 'Cam Off'}</span>
            </button>

            <button
              type="button"
              onClick={handleLeaveRoom}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Leave Room</span>
            </button>

            <button
              type="button"
              disabled={endingRoom}
              onClick={handleEndDiscussion}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 rounded-lg"
            >
              <PhoneOff className="w-4 h-4" aria-hidden="true" />
              <span>{endingRoom ? 'Evaluating with Gemini...' : 'End & Evaluate Discussion'}</span>
            </button>
          </div>
        </section>

        {mediaNotice && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
            {mediaNotice}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Video Grid + Preparation Points + Spoken Contributions */}
          <div className="lg:col-span-8 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Self Video Tile */}
              <div className="relative bg-slate-900 rounded-xl overflow-hidden aspect-video border border-slate-800 flex items-center justify-center">
                {camOn && localStreamRef.current ? (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-slate-300">
                    <div className="w-12 h-12 rounded-full bg-indigo-600 flex items-center justify-center text-base font-bold text-white">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="mt-2 text-xs text-slate-400">You (Camera Off)</span>
                  </div>
                )}
                <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between px-2.5 py-1 rounded-md bg-slate-950/75 text-white text-xs">
                  <span className="truncate font-medium">{user.name} (You)</span>
                  <span>
                    {micOn ? <Mic className="w-3.5 h-3.5 text-emerald-400" /> : <MicOff className="w-3.5 h-3.5 text-rose-400" />}
                  </span>
                </div>
              </div>

              {/* Remote Participants */}
              {remoteParticipants.length === 0 ? (
                <div className="bg-white border border-dashed border-slate-300 rounded-xl aspect-video flex flex-col items-center justify-center p-6 text-center">
                  <Users className="w-7 h-7 text-slate-400" aria-hidden="true" />
                  <p className="mt-2 text-xs font-semibold text-slate-700">
                    Waiting for peers to join Room {activeRoom.roomCode}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Other registered users can join from the Available Rooms list to connect via WebRTC.
                  </p>
                </div>
              ) : (
                remoteParticipants.map((p) => (
                  <RemoteVideoTile
                    key={p.socketId}
                    participant={p}
                    stream={remoteStreams[p.socketId]}
                  />
                ))
              )}
            </div>

            {/* Topic Preparation Points & Contribution Capture */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <section className="bg-white border border-slate-200 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-slate-900">Topic Preparation Points</h3>
                <ul className="mt-3 space-y-2 text-xs text-slate-600 list-disc pl-4 leading-relaxed">
                  {activeRoom.preparationPoints.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </section>

              <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">Log Your Spoken Argument</h3>
                <p className="text-xs text-slate-500">
                  Summarize points you spoke aloud so Gemini evaluates your full verbal & chat participation.
                </p>
                <form onSubmit={handleLogSpokenPoint} className="flex gap-2">
                  <input
                    type="text"
                    value={spokenNoteInput}
                    onChange={(e) => setSpokenNoteInput(e.target.value)}
                    placeholder="Key argument raised in audio..."
                    className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
                  >
                    Log Point
                  </button>
                </form>
                {loggedContributions.length > 0 && (
                  <ul className="text-xs text-slate-700 space-y-1 pt-2 border-t border-slate-100 list-disc pl-4">
                    {loggedContributions.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>

          {/* Right Column: Live Participants + Real-Time Socket.IO Chat */}
          <div className="lg:col-span-4 space-y-6">
            <section className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900">
                Live Participants ({participants.length})
              </h3>
              <ul className="mt-3 divide-y divide-slate-100 text-xs">
                {participants.map((p) => (
                  <li key={p.socketId} className="py-2 flex items-center justify-between">
                    <span className="font-medium text-slate-800">
                      {p.userName} {p.userId === user.id ? '(You)' : ''}
                    </span>
                    <span className="text-slate-500">
                      {p.micOn ? 'Mic On' : 'Muted'} · {p.camOn ? 'Video' : 'Audio/Chat'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col h-96">
              <h3 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-100">
                Real-Time Room Chat
              </h3>
              <div className="flex-1 overflow-y-auto py-3 space-y-3">
                {chatMessages.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">
                    No messages yet. Share your opening thesis to start the discussion.
                  </p>
                ) : (
                  chatMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`p-2.5 rounded-lg text-xs ${
                        msg.userId === user.id
                          ? 'bg-indigo-50 text-slate-900 ml-6'
                          : 'bg-slate-100 text-slate-800 mr-6'
                      }`}
                    >
                      <div className="font-semibold text-[11px] text-slate-700">{msg.userName}</div>
                      <p className="mt-0.5 leading-relaxed">{msg.text}</p>
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={handleSendChat} className="pt-3 border-t border-slate-100 flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Type a discussion message..."
                  aria-label="Room chat message"
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            </section>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
          {error}
        </div>
      )}

      {/* Individual GD Evaluation Report (when session ended or selected from history) */}
      {evaluatedReport && evaluatedReport.participant.evaluation && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <div className="text-xs text-indigo-600 font-semibold">
                Individual GD Evaluation · Room {evaluatedReport.session.roomCode}
              </div>
              <h2 className="text-lg font-semibold text-slate-900 mt-0.5">
                {evaluatedReport.session.topicTitle}
              </h2>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-xs text-slate-500">Your GD Score</div>
                <div className="font-display text-2xl font-bold text-indigo-700 tabular-nums">
                  {evaluatedReport.participant.evaluation.overallScore}%
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadPdfReport(
                    `/api/reports/pdf/gd/${evaluatedReport.session.id}`,
                    `InterviewPro_GD_${evaluatedReport.session.roomCode}.pdf`,
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                PDF Report
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              ['Communication', evaluatedReport.participant.evaluation.communicationSkills],
              ['Confidence', evaluatedReport.participant.evaluation.confidence],
              ['Clarity of Thoughts', evaluatedReport.participant.evaluation.clarityOfThoughts],
              ['Relevance to Topic', evaluatedReport.participant.evaluation.relevanceToTopic],
              ['Participation', evaluatedReport.participant.evaluation.participation],
              ['Listening Skills', evaluatedReport.participant.evaluation.listeningSkills],
              ['Collaboration', evaluatedReport.participant.evaluation.collaboration],
              ['Leadership', evaluatedReport.participant.evaluation.leadershipQualities],
            ].map(([label, val]) => (
              <div key={String(label)} className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">{label}</div>
                <div className="font-mono text-lg font-bold text-slate-900 mt-1 tabular-nums">{val}%</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
            <div>
              <h3 className="text-xs font-semibold text-emerald-700 mb-2">Strengths</h3>
              <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                {evaluatedReport.participant.evaluation.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-rose-700 mb-2">Weaknesses</h3>
              <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                {evaluatedReport.participant.evaluation.weaknesses.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-indigo-700 mb-2">Improvement Suggestions</h3>
              <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                {evaluatedReport.participant.evaluation.improvementSuggestions.map((sg, i) => (
                  <li key={i}>{sg}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Topics + Create Room */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">AI-Generated GD Topics</h2>
              <p className="text-xs text-slate-500 mt-0.5">Tailored for {roleLabel} discussions</p>
            </div>
            <button
              type="button"
              disabled={loadingTopics}
              onClick={handleGenerateTopics}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingTopics ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{loadingTopics ? 'Generating...' : 'Generate Fresh Topics'}</span>
            </button>
          </div>

          <div className="space-y-3">
            {topics.map((topic) => {
              const isPicked = selectedTopic?.id === topic.id;
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => setSelectedTopic(topic)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors ${
                    isPicked
                      ? 'border-indigo-600 bg-indigo-50/40'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="text-sm font-semibold text-slate-900">{topic.title}</div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{topic.description}</p>
                  <ul className="mt-2.5 space-y-1 text-[11px] text-slate-500 list-disc pl-4">
                    {topic.preparationPoints.map((pt, idx) => (
                      <li key={idx}>{pt}</li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </div>
        </section>

        {/* Create Room & Available Rooms */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900">Create Collaborative GD Room</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Start a live multi-user WebRTC audio/video room on the selected topic
            </p>
            <form onSubmit={handleCreateRoom} className="mt-4 space-y-3">
              <div>
                <label htmlFor="gd-room-title" className="block text-xs font-semibold text-slate-700 mb-1">
                  Room Title
                </label>
                <input
                  id="gd-room-title"
                  type="text"
                  value={roomTitle}
                  onChange={(e) => setRoomTitle(e.target.value)}
                  placeholder={`${roleLabel} Placement Practice Room`}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="gd-duration" className="block text-xs font-semibold text-slate-700 mb-1">
                  Discussion Timer
                </label>
                <select
                  id="gd-duration"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value={10}>10 Minutes</option>
                  <option value={15}>15 Minutes</option>
                  <option value={20}>20 Minutes</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={creatingRoom || !selectedTopic}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{creatingRoom ? 'Opening Room...' : 'Create & Enter GD Room'}</span>
              </button>
            </form>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900">Available Active Rooms</h2>
            <div className="mt-3 divide-y divide-slate-100">
              {rooms.filter((r) => r.status !== 'completed').length === 0 ? (
                <p className="py-6 text-xs text-slate-400 text-center">No active rooms right now. Create one above.</p>
              ) : (
                rooms
                  .filter((r) => r.status !== 'completed')
                  .map((room) => (
                    <div key={room.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">{room.title}</div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">{room.topicTitle}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          {room.roomCode} · {room.participantIds.length}/{room.maxParticipants} participants
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleJoinExisting(room.id)}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shrink-0"
                      >
                        Join Room
                      </button>
                    </div>
                  ))
              )}
            </div>
          </section>
        </div>
      </div>

      {/* GD Session History */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-slate-900">Past GD Evaluations</h3>
        <div className="mt-3 overflow-x-auto">
          {history.length === 0 ? (
            <p className="py-6 text-xs text-slate-400 text-center">No completed GD sessions yet.</p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 px-3">Topic</th>
                  <th className="py-2 px-3">Room</th>
                  <th className="py-2 px-3 text-right">GD Score</th>
                  <th className="py-2 pl-3 text-right">Report</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {history.map(({ participant, session }) => (
                  <tr key={participant.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 text-slate-500 tabular-nums">
                      {formatShortDate(participant.joinedAt)}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {session?.topicTitle || 'Collaborative GD Session'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{session?.roomCode || '—'}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-indigo-700 tabular-nums">
                      {participant.evaluation ? `${participant.evaluation.overallScore}%` : 'Pending'}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      {session && participant.evaluation && (
                        <button
                          type="button"
                          onClick={() => setEvaluatedReport({ session, participant })}
                          className="font-semibold text-indigo-600 hover:text-indigo-800"
                        >
                          View Report
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
