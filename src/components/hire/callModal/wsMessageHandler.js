export function createWsMessageHandler({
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
  onReady,
}) {
  return (event) => {
    try {
      const payload = JSON.parse(event.data);
      if (payload.type === 'ready') {
        setPhase('live');
        onReady?.();
        if (!timerRef.current) {
          timerRef.current = setInterval(() => {
            setElapsedSeconds((prev) => prev + 1);
          }, 1000);
        }
      } else if (payload.type === 'stage_update' && payload.stage) {
        setStage?.(payload.stage);
      } else if (payload.type === 'case_card' && payload.title && payload.scenario) {
        setCaseCard?.({
          title: payload.title,
          scenario: payload.scenario,
          codeSnippet: payload.codeSnippet || null,
        });
      } else if (payload.type === 'transcript_delta' && payload.text) {
        setStreamingAiText?.((prev) => (prev ? `${prev} ${payload.text}` : payload.text));
      } else if (payload.type === 'ai_thinking') {
        const busy = Boolean(payload.thinking);
        setAiThinking(busy);
        if (busy) {
          clearPlaybackTailTimer();
          aiTurnBusyRef.current = true;
          serverTurnDoneRef.current = false;
        } else if (activeSourcesRef.current.length === 0) {
          serverTurnDoneRef.current = true;
          releaseAiEchoGuardSoon();
        }
      } else if (payload.type === 'audio' && payload.data) {
        setAiThinking(false);
        enqueuePcm24kAudio(payload.data);
      } else if (payload.type === 'interrupted') {
        setAiThinking(false);
        setStreamingAiText?.('');
        serverTurnDoneRef.current = true;
        stopQueuedAiAudio();
      } else if (payload.type === 'turnComplete') {
        setAiThinking(false);
        setStreamingAiText?.('');
        serverTurnDoneRef.current = true;
        if (activeSourcesRef.current.length === 0) {
          releaseAiEchoGuardSoon();
        }
      } else if (payload.type === 'interim_transcript') {
        setInterimText(payload.text || '');
      } else if (payload.type === 'clear_interim') {
        setInterimText('');
      } else if (payload.type === 'transcript' && payload.text) {
        if (payload.speaker === 'candidate') {
          setInterimText('');
        } else if (payload.speaker === 'interviewer') {
          setStreamingAiText?.('');
        }
        setTranscript((prev) => {
          if (payload.isFinalTurn) {
            return [...prev, { speaker: payload.speaker, text: payload.text, turnId: payload.turnId ?? null }];
          }
          const last = prev[prev.length - 1];
          if (last && last.speaker === payload.speaker) {
            const updated = [...prev];
            updated[updated.length - 1] = {
              ...last,
              text: `${last.text}${payload.text}`,
            };
            return updated;
          }
          return [...prev, { speaker: payload.speaker, text: payload.text, turnId: payload.turnId ?? null }];
        });
      } else if (payload.type === 'transcript_corrected' && payload.text) {
        setTranscript((prev) => {
          const targetSpeaker = payload.speaker || 'candidate';
          const targetTurnId = payload.turnId ?? null;
          if (targetTurnId !== null) {
            const matchIdx = prev.findIndex((t) => t.speaker === targetSpeaker && t.turnId === targetTurnId);
            if (matchIdx >= 0) {
              const updated = [...prev];
              updated[matchIdx] = { ...updated[matchIdx], text: payload.text };
              return updated;
            }
          }
          for (let i = prev.length - 1; i >= 0; i -= 1) {
            if (prev[i].speaker === targetSpeaker) {
              const updated = [...prev];
              updated[i] = { ...updated[i], text: payload.text };
              return updated;
            }
          }
          return prev;
        });
      } else if (payload.type === 'interview_ready_to_score') {
        finalizeAndScoreInterview();
      } else if (payload.type === 'error') {
        setErrorMessage(payload.message || 'ხმოვან სერვერთან კავშირი ვერ შედგა.');
        setPhase('error');
        cleanupMediaAndSocket();
      }
    } catch {}
  };
}
