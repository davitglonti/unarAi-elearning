const RECORD_SEPARATOR = '\x1e';

function resolveStudyPartyHubUrl(token) {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://unarai.com';
  const apiBase = import.meta?.env?.VITE_API_BASE_URL || '';
  let base = origin;
  if (apiBase && /^https?:\/\//i.test(apiBase)) {
    try {
      base = new URL(apiBase).origin;
    } catch {
      base = origin;
    }
  }
  const wsBase = base.replace(/^http/i, 'ws');
  const qs = token ? `?access_token=${encodeURIComponent(token)}` : '';
  return `${wsBase}/hubs/study-party${qs}`;
}

/**
 * Zero-dependency ASP.NET Core SignalR JSON Hub Protocol v1 WebSocket client
 * for Study Party ("უყურე მეგობართან ერთად") real-time playback, chat & reactions.
 */
export function createStudyPartyClient({
  roomCode,
  getToken,
  onStateSynced,
  onChatMessage,
  onReaction,
  onMemberJoined,
  onMemberLeft,
  onRoomClosed,
  onConnectionChange,
}) {
  let ws = null;
  let closed = false;
  let ready = false;
  let reconnectTimer = null;
  let invocationId = 0;

  const sendRaw = (obj) => {
    if (!ws || ws.readyState !== 1) return false;
    try {
      ws.send(`${JSON.stringify(obj)}${RECORD_SEPARATOR}`);
      return true;
    } catch {
      return false;
    }
  };

  const invoke = (target, arg) => {
    if (!ready) return false;
    invocationId += 1;
    return sendRaw({
      type: 1,
      invocationId: String(invocationId),
      target,
      arguments: arg !== undefined ? [arg] : [],
    });
  };

  const scheduleReconnect = () => {
    if (closed || reconnectTimer) return;
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, 3500);
  };

  const connect = () => {
    if (closed || typeof WebSocket === 'undefined' || !roomCode) return;
    const token = typeof getToken === 'function' ? getToken() : '';
    if (!token) return;

    try {
      ws = new WebSocket(resolveStudyPartyHubUrl(token));
    } catch {
      onConnectionChange?.(false);
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      sendRaw({ protocol: 'json', version: 1 });
    };

    ws.onmessage = (event) => {
      if (typeof event.data !== 'string') return;
      const frames = event.data.split(RECORD_SEPARATOR);
      for (const frame of frames) {
        const trimmed = frame.trim();
        if (!trimmed) continue;
        let msg;
        try {
          msg = JSON.parse(trimmed);
        } catch {
          continue;
        }
        if (msg && Object.keys(msg).length === 0 && !ready) {
          ready = true;
          onConnectionChange?.(true);
          invoke('JoinRoom', roomCode);
          continue;
        }
        if (msg?.type === 6) {
          sendRaw({ type: 6 });
          continue;
        }
        if (msg?.type === 1 && msg?.target) {
          const arg = Array.isArray(msg.arguments) ? msg.arguments[0] : undefined;
          if (msg.target === 'RoomStateSynced') {
            onStateSynced?.(arg);
          } else if (msg.target === 'ChatMessageReceived') {
            onChatMessage?.(arg);
          } else if (msg.target === 'ReactionReceived') {
            onReaction?.(arg);
          } else if (msg.target === 'MemberJoined') {
            onMemberJoined?.(arg);
          } else if (msg.target === 'MemberLeft') {
            onMemberLeft?.(arg);
          } else if (msg.target === 'RoomClosed') {
            onRoomClosed?.(arg);
          }
        }
      }
    };

    ws.onerror = () => {
      ready = false;
      onConnectionChange?.(false);
    };

    ws.onclose = () => {
      ready = false;
      ws = null;
      onConnectionChange?.(false);
      scheduleReconnect();
    };
  };

  return {
    connect,
    isConnected: () => ready && ws !== null && ws.readyState === 1,
    syncPlayback: (payload) => invoke('SyncPlayback', { code: roomCode, ...payload }),
    sendChat: (content, videoTimestampSeconds = null) =>
      invoke('SendChat', { code: roomCode, content, videoTimestampSeconds }),
    sendReaction: (emoji) => invoke('SendReaction', { code: roomCode, emoji }),
    disconnect() {
      if (ready && roomCode) {
        invoke('LeaveRoom', roomCode);
      }
      closed = true;
      ready = false;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
        ws = null;
      }
    },
  };
}
