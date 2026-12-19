import { useRef, useState } from 'react';
import { base64ToInt16Array } from './audioUtils';

export function useAiAudioPlayer(wsRef) {
  const [aiSpeaking, setAiSpeaking] = useState(false);

  const playbackCtxRef = useRef(null);
  const activeSourcesRef = useRef([]);
  const nextPlayTimeRef = useRef(0);
  const aiTurnBusyRef = useRef(false);
  const serverTurnDoneRef = useRef(true);
  const playbackTailTimerRef = useRef(null);

  const clearPlaybackTailTimer = () => {
    if (playbackTailTimerRef.current) {
      clearTimeout(playbackTailTimerRef.current);
      playbackTailTimerRef.current = null;
    }
  };

  const releaseAiEchoGuardSoon = () => {
    clearPlaybackTailTimer();
    playbackTailTimerRef.current = setTimeout(() => {
      playbackTailTimerRef.current = null;
      if (activeSourcesRef.current.length === 0) {
        aiTurnBusyRef.current = false;
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          try {
            wsRef.current.send(JSON.stringify({ type: 'ai_playback_ended' }));
          } catch {}
        }
      }
    }, 260);
  };

  const stopQueuedAiAudio = () => {
    clearPlaybackTailTimer();
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {}
    });
    activeSourcesRef.current = [];
    if (playbackCtxRef.current) {
      nextPlayTimeRef.current = playbackCtxRef.current.currentTime;
    } else {
      nextPlayTimeRef.current = 0;
    }
    setAiSpeaking(false);
    aiTurnBusyRef.current = false;
  };

  const enqueuePcm24kAudio = (base64Pcm) => {
    const ctx = playbackCtxRef.current;
    if (!ctx) return;

    const pcm16 = base64ToInt16Array(base64Pcm);
    if (!pcm16.length) return;

    clearPlaybackTailTimer();
    aiTurnBusyRef.current = true;
    if (serverTurnDoneRef.current && activeSourcesRef.current.length === 0) {
      serverTurnDoneRef.current = false;
    }

    const audioBuffer = ctx.createBuffer(1, pcm16.length, 24000);
    const channelData = audioBuffer.getChannelData(0);
    for (let i = 0; i < pcm16.length; i += 1) {
      channelData[i] = pcm16[i] / 32768.0;
    }

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime + 0.02, nextPlayTimeRef.current);
    nextPlayTimeRef.current = startAt + audioBuffer.duration;
    setAiSpeaking(true);

    activeSourcesRef.current.push(source);
    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
      if (activeSourcesRef.current.length === 0) {
        setAiSpeaking(false);
        if (serverTurnDoneRef.current) {
          releaseAiEchoGuardSoon();
        }
      }
    };
    source.start(startAt);
  };

  const cleanupPlayback = () => {
    clearPlaybackTailTimer();
    aiTurnBusyRef.current = false;
    serverTurnDoneRef.current = true;

    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {}
    });
    activeSourcesRef.current = [];
    nextPlayTimeRef.current = 0;

    if (playbackCtxRef.current) {
      try {
        playbackCtxRef.current.close();
      } catch {}
      playbackCtxRef.current = null;
    }
  };

  return {
    aiSpeaking,
    setAiSpeaking,
    playbackCtxRef,
    activeSourcesRef,
    aiTurnBusyRef,
    serverTurnDoneRef,
    clearPlaybackTailTimer,
    releaseAiEchoGuardSoon,
    stopQueuedAiAudio,
    enqueuePcm24kAudio,
    cleanupPlayback,
  };
}
