import { API_ORIGIN, getStoredToken } from '../api/httpClient';
import type {
  StudyPartyMessage,
  StudyPartyReaction,
  StudyPartySyncState,
} from '../types/api';

const RECORD_SEPARATOR = '\x1e';

export function normalizeStudyPartyCode(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
}

function buildHubUrl(token: string): string {
  const wsBase = API_ORIGIN.replace(/^http/i, 'ws');
  return `${wsBase}/hubs/study-party?access_token=${encodeURIComponent(token)}`;
}

export interface StudyPartySyncHandlers {
  onPlaybackSynced?: (state: StudyPartySyncState) => void;
  onChatMessage?: (message: StudyPartyMessage) => void;
  onReaction?: (reaction: StudyPartyReaction) => void;
  onConnectionChange?: (connected: boolean) => void;
}

export interface StudyPartySyncClient {
  connect: () => void;
  disconnect: () => void;
  invoke: (target: string, arg?: unknown) => boolean;
}

/**
 * Zero-dependency SignalR JSON Hub Protocol v1 WebSocket client for Study Party rooms.
 * Automatically joins the room on connect/reconnect.
 */
export function createStudyPartySyncClient(
  roomCode: string,
  handlers: StudyPartySyncHandlers
): StudyPartySyncClient {
  const normalizedCode = normalizeStudyPartyCode(roomCode);
  let ws: WebSocket | null = null;
  let closed = false;
  let ready = false;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let invocationId = 0;

  const sendRaw = (obj: unknown): boolean => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try {
      ws.send(`${JSON.stringify(obj)}${RECORD_SEPARATOR}`);
      return true;
    } catch {
      return false;
    }
  };

  const invoke = (target: string, arg?: unknown): boolean => {
    if (!ready) return false;
    invocationId += 1;
    return sendRaw({
      type: 1,
      invocationId: String(invocationId),
      target,
      arguments: arg === undefined ? [] : [arg],
    });
  };

  const scheduleReconnect = () => {
    if (closed || reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, 4500);
  };

  const connect = async () => {
    if (closed || !normalizedCode) return;
    const token = await getStoredToken().catch(() => null);
    if (!token || closed) return;

    try {
      ws = new WebSocket(buildHubUrl(token));
    } catch {
      handlers.onConnectionChange?.(false);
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
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(trimmed) as Record<string, unknown>;
        } catch {
          continue;
        }
        if (Object.keys(msg).length === 0 && !ready) {
          ready = true;
          handlers.onConnectionChange?.(true);
          invoke('JoinRoom', normalizedCode);
          continue;
        }
        if (msg.type === 6) {
          sendRaw({ type: 6 });
          continue;
        }
        if (msg.type === 1 && typeof msg.target === 'string') {
          const args = Array.isArray(msg.arguments) ? msg.arguments : [];
          const first = args[0];
          if ((msg.target === 'RoomStateSynced' || msg.target === 'PlaybackSynced') && first) {
            handlers.onPlaybackSynced?.(first as StudyPartySyncState);
          } else if (msg.target === 'ChatMessageReceived' && first) {
            handlers.onChatMessage?.(first as StudyPartyMessage);
          } else if (msg.target === 'ReactionReceived' && first) {
            handlers.onReaction?.(first as StudyPartyReaction);
          }
        }
      }
    };

    ws.onerror = () => {
      ready = false;
      handlers.onConnectionChange?.(false);
    };

    ws.onclose = () => {
      ready = false;
      ws = null;
      handlers.onConnectionChange?.(false);
      scheduleReconnect();
    };
  };

  const disconnect = () => {
    closed = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (ready && normalizedCode) {
      invoke('LeaveRoom', normalizedCode);
    }
    ready = false;
    try {
      ws?.close();
    } catch {
      // ignore close errors
    }
    ws = null;
  };

  return { connect, disconnect, invoke };
}
