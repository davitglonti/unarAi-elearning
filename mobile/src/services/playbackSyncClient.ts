import { API_ORIGIN, getStoredToken } from '../api/httpClient';
import type {
  PlaybackHandoffEvent,
  PlaybackRemoteCommand,
  PlaybackSyncState,
} from '../types/api';

const RECORD_SEPARATOR = '\x1e';

function buildHubUrl(token: string): string {
  const wsBase = API_ORIGIN.replace(/^http/i, 'ws');
  return `${wsBase}/hubs/playback?access_token=${encodeURIComponent(token)}`;
}

export interface PlaybackSyncClientHandlers {
  onStateUpdated?: (state: PlaybackSyncState) => void;
  onRemoteCommand?: (command: PlaybackRemoteCommand) => void;
  onHandoffRequested?: (event: PlaybackHandoffEvent) => void;
  onConnectionChange?: (connected: boolean) => void;
}

export interface PlaybackSyncClient {
  connect: () => void;
  disconnect: () => void;
  isConnected: () => boolean;
  invoke: (target: string, arg?: unknown) => boolean;
}

/**
 * Zero-dependency SignalR JSON Hub Protocol v1 WebSocket client for React Native.
 * Automatically reconnects and lets callers fall back to REST when offline/blocked.
 */
export function createMobilePlaybackSyncClient(
  handlers: PlaybackSyncClientHandlers
): PlaybackSyncClient {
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

  const scheduleReconnect = () => {
    if (closed || reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, 5000);
  };

  const connect = async () => {
    if (closed) return;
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
          continue;
        }
        if (msg.type === 6) {
          sendRaw({ type: 6 });
          continue;
        }
        if (msg.type === 1 && typeof msg.target === 'string') {
          const args = Array.isArray(msg.arguments) ? msg.arguments : [];
          const first = args[0];
          if (msg.target === 'PlaybackStateUpdated' && first) {
            handlers.onStateUpdated?.(first as PlaybackSyncState);
          } else if (msg.target === 'RemoteCommandReceived' && first) {
            handlers.onRemoteCommand?.(first as PlaybackRemoteCommand);
          } else if (msg.target === 'HandoffRequested' && first) {
            handlers.onHandoffRequested?.(first as PlaybackHandoffEvent);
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

  return {
    connect: () => {
      closed = false;
      connect();
    },
    isConnected: () => ready && ws !== null && ws.readyState === WebSocket.OPEN,
    invoke: (target: string, arg?: unknown) => {
      if (!ready) return false;
      invocationId += 1;
      return sendRaw({
        type: 1,
        invocationId: String(invocationId),
        target,
        arguments: arg !== undefined ? [arg] : [],
      });
    },
    disconnect: () => {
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
