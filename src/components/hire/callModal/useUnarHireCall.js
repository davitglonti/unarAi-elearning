import { useEffect, useRef, useState } from 'react';
import { hireApi } from '../../../services/api/hireApi';
import {
  arrayBufferToBase64,
  getMicStartErrorMessage,
  setupCallAudioPipeline,
} from './audioUtils';
import { useAiAudioPlayer } from './useAiAudioPlayer';
import { createWsMessageHandler } from './wsMessageHandler';

export function useUnarHireCall({ course, isOpen, onCompleted, stopMicTest }) {
  const [phase, setPhase] = useState('precall'); // 'precall' | 'connecting' | 'live' | 'scoring' | 'error'
  const [language, setLanguage] = useState('ka');
  const [isPracticeMode, setIsPracticeMode] = useState(false);
  const [interviewerStyle, setInterviewerStyle] = useState('mentor'); // 'mentor' | 'strict'
  const [stage, setStage] = useState('intro'); // 'intro' | 'practical' | 'debugging' | 'closing'
  const [caseCard, setCaseCard] = useState(null);
  const [streamingAiText, setStreamingAiText] = useState('');
  const [muted, setMuted] = useState(false);
  const [turnMode, setTurnMode] = useState('vad'); // 'vad' | 'manual' (Thinking Mode)
  const turnModeRef = useRef('vad');
  turnModeRef.current = turnMode;
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [aiThinking, setAiThinking] = useState(false);
  const [transcript, setTranscript] = useState([]);
  const [interimText, setInterimText] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [focusWarning, setFocusWarning] = useState(false);

  const lastBlurAtRef = useRef(0);
  const interviewIdRef = useRef(null);
  const wsRef = useRef(null);
  const micCtxRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const workletNodeRef = useRef(null);
  const timerRef = useRef(null);
  const elapsedSecondsRef = useRef(0);
  elapsedSecondsRef.current = elapsedSeconds;
  const finishingRef = useRef(false);
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;
  const stopMicTestRef = useRef(stopMicTest);
  stopMicTestRef.current = stopMicTest;

  const {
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
  } = useAiAudioPlayer(wsRef);

  const cleanupMediaAndSocket = () => {
    stopMicTestRef.current?.();
    cleanupPlayback();

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (workletNodeRef.current) {
      try {
        workletNodeRef.current.disconnect();
      } catch {}
      workletNodeRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      mediaStreamRef.current = null;
    }

    if (micCtxRef.current) {
      try {
        micCtxRef.current.close();
      } catch {}
      micCtxRef.current = null;
    }

    if (wsRef.current) {
      try {
        if (
          wsRef.current.readyState === WebSocket.OPEN ||
          wsRef.current.readyState === WebSocket.CONNECTING
        ) {
          wsRef.current.close(1000, 'Closed by client');
        }
      } catch {}
      wsRef.current = null;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      cleanupMediaAndSocket();
      setPhase('precall');
      setMuted(false);
      setTurnMode('vad');
      setIsPracticeMode(false);
      setInterviewerStyle('mentor');
      setStage('intro');
      setCaseCard(null);
      setStreamingAiText('');
      setElapsedSeconds(0);
      setMicLevel(0);
      setAiSpeaking(false);
      setAiThinking(false);
      setTranscript([]);
      setInterimText('');
      setErrorMessage('');
      setTabSwitchCount(0);
      setFocusWarning(false);
      interviewIdRef.current = null;
      finishingRef.current = false;
    }
    return () => {
      cleanupMediaAndSocket();
    };
  }, [isOpen]);

  // Anti-Cheat Focus Guard: detect tab/window switching during active live interview
  useEffect(() => {
    if (!isOpen || phase !== 'live') return undefined;

    const recordFocusLoss = () => {
      const now = Date.now();
      if (now - lastBlurAtRef.current < 1500) return;
      lastBlurAtRef.current = now;
      setTabSwitchCount((c) => c + 1);
      setFocusWarning(true);
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        try {
          wsRef.current.send(JSON.stringify({ type: 'tab_switch' }));
        } catch {}
      }
    };

    const handleVisibility = () => {
      if (document.hidden) recordFocusLoss();
    };
    const handleBlur = () => {
      recordFocusLoss();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
    };
  }, [isOpen, phase]);

  // Spacebar shortcut for natural turn-taking (interrupt speaking AI or submit current spoken answer)
  useEffect(() => {
    if (!isOpen || phase !== 'live') return undefined;
    const onKeyDown = (e) => {
      if (e.code !== 'Space' || e.repeat) return;
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'button') return;
      e.preventDefault();
      if (aiSpeaking) {
        handleInterruptAi();
      } else if (!aiThinking && !muted && (turnMode === 'manual' || interimText)) {
        handleFinishTurn();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, phase, aiSpeaking, aiThinking, muted, interimText, turnMode]);

  const finalizeAndScoreInterview = async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    setPhase('scoring');

    try {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'end' }));
      }
    } catch {}

    // Give backend relay ~400ms to flush final transcript row before scoring
    await new Promise((r) => setTimeout(r, 450));
    const id = interviewIdRef.current;
    cleanupMediaAndSocket();
    if (!isOpenRef.current) return;

    try {
      if (!id) {
        throw new Error('ინტერვიუს იდენტიფიკატორი ვერ მოიძებნა.');
      }
      const detail = await hireApi.completeInterview(id);
      if (!isOpenRef.current) return;
      onCompleted?.(detail);
    } catch (err) {
      if (!isOpenRef.current) return;
      setErrorMessage(err?.message || 'შეფასების შენახვისას დაფიქსირდა შეცდომა.');
      setPhase('error');
    }
  };

  const handleWsMessage = createWsMessageHandler({
    setPhase,
    setAiThinking,
    setInterimText,
    setTranscript,
    setStreamingAiText,
    setStage,
    setCaseCard,
    setErrorMessage,
    timerRef,
    setElapsedSeconds,
    activeSourcesRef,
    aiTurnBusyRef,
    serverTurnDoneRef,
    clearPlaybackTailTimer,
    releaseAiEchoGuardSoon,
    stopQueuedAiAudio,
    enqueuePcm24kAudio,
    finalizeAndScoreInterview,
    cleanupMediaAndSocket,
    onReady: () => {
      if (turnModeRef.current === 'manual' && wsRef.current?.readyState === WebSocket.OPEN) {
        try {
          wsRef.current.send(JSON.stringify({ type: 'turn_mode', mode: 'manual' }));
        } catch {}
      }
    },
  });

  const handleStartCall = async () => {
    stopMicTestRef.current?.();
    setErrorMessage('');
    setPhase('connecting');
    finishingRef.current = false;

    try {
      const workletNode = await setupCallAudioPipeline({
        playbackCtxRef,
        micCtxRef,
        mediaStreamRef,
        workletNodeRef,
      });

      if (!isOpenRef.current) {
        cleanupMediaAndSocket();
        return;
      }

      const started = await hireApi.startInterview(course.courseId, language, {
        isPracticeMode,
        interviewerStyle,
      });
      if (!isOpenRef.current) {
        cleanupMediaAndSocket();
        return;
      }
      interviewIdRef.current = started.interviewId;

      const wsUrl = hireApi.buildWsUrl(started.interviewId, started.wsTicket);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      workletNode.port.onmessage = (event) => {
        const msg = event.data;
        if (!msg) return;
        if (typeof msg.rms === 'number') {
          setMicLevel(aiTurnBusyRef.current ? 0 : Math.min(1, msg.rms * 6));
        }
        if (
          msg.type === 'audio' &&
          msg.buffer &&
          !aiTurnBusyRef.current &&
          ws.readyState === WebSocket.OPEN
        ) {
          ws.send(
            JSON.stringify({
              type: 'audio',
              data: arrayBufferToBase64(msg.buffer),
            }),
          );
        }
      };

      aiTurnBusyRef.current = true;
      serverTurnDoneRef.current = false;

      ws.onmessage = handleWsMessage;

      ws.onerror = () => {
        if (!finishingRef.current) {
          setErrorMessage('ხმოვან სერვერთან კავშირი გაწყდა.');
          setPhase('error');
          cleanupMediaAndSocket();
        }
      };

      ws.onclose = (ev) => {
        if (!finishingRef.current && ev.code !== 1000) {
          if (elapsedSecondsRef.current >= 25) {
            finalizeAndScoreInterview();
          } else {
            setErrorMessage(ev.reason || 'ხმოვანი სესია დასრულდა.');
            setPhase('error');
            cleanupMediaAndSocket();
          }
        }
      };
    } catch (err) {
      cleanupMediaAndSocket();
      setErrorMessage(getMicStartErrorMessage(err));
      setPhase('error');
    }
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    workletNodeRef.current?.port?.postMessage({ muted: nextMuted });
    if (nextMuted && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'audioStreamEnd' }));
    }
  };

  const handleInterruptAi = () => {
    stopQueuedAiAudio();
    setAiThinking(false);
    serverTurnDoneRef.current = true;
    aiTurnBusyRef.current = false;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify({ type: 'interrupt' }));
      } catch {}
    }
  };

  const handleFinishTurn = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify({ type: 'finish_turn' }));
      } catch {}
    }
  };

  const handleChangeTurnMode = (nextMode) => {
    const normalized = nextMode === 'manual' ? 'manual' : 'vad';
    setTurnMode(normalized);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify({ type: 'turn_mode', mode: normalized }));
      } catch {}
    }
  };

  const handleRepeatQuestion = () => {
    if (aiSpeaking || aiThinking) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify({ type: 'repeat_question' }));
      } catch {}
    }
  };

  return {
    phase,
    setPhase,
    language,
    setLanguage,
    isPracticeMode,
    setIsPracticeMode,
    interviewerStyle,
    setInterviewerStyle,
    stage,
    caseCard,
    streamingAiText,
    muted,
    turnMode,
    handleChangeTurnMode,
    elapsedSeconds,
    micLevel,
    aiSpeaking,
    aiThinking,
    transcript,
    interimText,
    errorMessage,
    tabSwitchCount,
    focusWarning,
    setFocusWarning,
    cleanupMediaAndSocket,
    handleStartCall,
    finalizeAndScoreInterview,
    toggleMute,
    handleInterruptAi,
    handleFinishTurn,
    handleRepeatQuestion,
  };
}
