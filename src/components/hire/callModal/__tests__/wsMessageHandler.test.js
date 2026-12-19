import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createWsMessageHandler } from '../wsMessageHandler';

function makeHarness() {
  let transcript = [];
  const state = {
    phase: 'connecting',
    aiThinking: false,
    interimText: '',
    errorMessage: '',
    elapsedSeconds: 0,
  };

  const timerRef = { current: null };
  const activeSourcesRef = { current: [] };
  const aiTurnBusyRef = { current: false };
  const serverTurnDoneRef = { current: true };

  const mocks = {
    setPhase: vi.fn((v) => { state.phase = v; }),
    setAiThinking: vi.fn((v) => { state.aiThinking = v; }),
    setInterimText: vi.fn((v) => { state.interimText = v; }),
    setTranscript: vi.fn((updater) => {
      transcript = typeof updater === 'function' ? updater(transcript) : updater;
    }),
    setErrorMessage: vi.fn((v) => { state.errorMessage = v; }),
    setElapsedSeconds: vi.fn((updater) => {
      state.elapsedSeconds = typeof updater === 'function' ? updater(state.elapsedSeconds) : updater;
    }),
    clearPlaybackTailTimer: vi.fn(),
    releaseAiEchoGuardSoon: vi.fn(),
    stopQueuedAiAudio: vi.fn(),
    enqueuePcm24kAudio: vi.fn(),
    finalizeAndScoreInterview: vi.fn(),
    cleanupMediaAndSocket: vi.fn(),
  };

  const handler = createWsMessageHandler({
    ...mocks,
    timerRef,
    activeSourcesRef,
    aiTurnBusyRef,
    serverTurnDoneRef,
  });

  const send = (payload) => handler({ data: JSON.stringify(payload) });

  return {
    state,
    getTranscript: () => transcript,
    timerRef,
    activeSourcesRef,
    aiTurnBusyRef,
    serverTurnDoneRef,
    mocks,
    send,
  };
}

describe('UnarHire wsMessageHandler', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('transitions to live phase and starts call timer on ready', () => {
    const h = makeHarness();
    h.send({ type: 'ready' });

    expect(h.state.phase).toBe('live');
    expect(h.timerRef.current).not.toBeNull();
    vi.advanceTimersByTime(3000);
    expect(h.state.elapsedSeconds).toBe(3);

    clearInterval(h.timerRef.current);
  });

  it('handles ai_thinking, audio enqueue, interrupted, and turnComplete', () => {
    const h = makeHarness();
    h.send({ type: 'ai_thinking', thinking: true });
    expect(h.state.aiThinking).toBe(true);
    expect(h.aiTurnBusyRef.current).toBe(true);
    expect(h.mocks.clearPlaybackTailTimer).toHaveBeenCalledTimes(1);

    h.send({ type: 'audio', data: 'AAAA' });
    expect(h.state.aiThinking).toBe(false);
    expect(h.mocks.enqueuePcm24kAudio).toHaveBeenCalledWith('AAAA');

    h.send({ type: 'interrupted' });
    expect(h.mocks.stopQueuedAiAudio).toHaveBeenCalledTimes(1);
    expect(h.serverTurnDoneRef.current).toBe(true);

    h.send({ type: 'turnComplete' });
    expect(h.mocks.releaseAiEchoGuardSoon).toHaveBeenCalledTimes(1);
  });

  it('updates interim transcript, appends final turns, and applies transcript_corrected by turnId', () => {
    const h = makeHarness();
    h.send({ type: 'interim_transcript', text: 'ვმუშაობ რეაქტ...' });
    expect(h.state.interimText).toBe('ვმუშაობ რეაქტ...');

    h.send({ type: 'transcript', speaker: 'candidate', text: 'ვმუშაობ რეაქტზე', isFinalTurn: true, turnId: 7 });
    expect(h.state.interimText).toBe('');
    expect(h.getTranscript()).toEqual([{ speaker: 'candidate', text: 'ვმუშაობ რეაქტზე', turnId: 7 }]);

    h.send({ type: 'transcript', speaker: 'ai', text: 'კარგი, ', isFinalTurn: false });
    h.send({ type: 'transcript', speaker: 'ai', text: 'მოყევი ჰუკებზე.', isFinalTurn: false });
    expect(h.getTranscript()[1].text).toBe('კარგი, მოყევი ჰუკებზე.');

    // Correction targeted specifically to turnId 7
    h.send({ type: 'transcript_corrected', speaker: 'candidate', turnId: 7, text: 'ვმუშაობ React-ზე' });
    expect(h.getTranscript()[0].text).toBe('ვმუშაობ React-ზე');
  });

  it('triggers scoring on interview_ready_to_score and cleans up on error', () => {
    const h = makeHarness();
    h.send({ type: 'interview_ready_to_score' });
    expect(h.mocks.finalizeAndScoreInterview).toHaveBeenCalledTimes(1);

    h.send({ type: 'error', message: 'ASR disconnected' });
    expect(h.state.phase).toBe('error');
    expect(h.state.errorMessage).toBe('ASR disconnected');
    expect(h.mocks.cleanupMediaAndSocket).toHaveBeenCalledTimes(1);
  });
});
