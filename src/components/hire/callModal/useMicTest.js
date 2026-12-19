import { useCallback, useRef, useState } from 'react';
import { playSpeakerTestTone } from './audioUtils';

export function useMicTest() {
  const [micTesting, setMicTesting] = useState(false);
  const [micTestLevel, setMicTestLevel] = useState(0);
  const [micTestDetected, setMicTestDetected] = useState(false);
  const [micTestError, setMicTestError] = useState('');

  const testStreamRef = useRef(null);
  const testCtxRef = useRef(null);
  const testRafRef = useRef(null);

  const stopMicTest = useCallback(() => {
    if (testRafRef.current) {
      cancelAnimationFrame(testRafRef.current);
      testRafRef.current = null;
    }
    if (testStreamRef.current) {
      testStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      testStreamRef.current = null;
    }
    if (testCtxRef.current) {
      try {
        testCtxRef.current.close();
      } catch {}
      testCtxRef.current = null;
    }
    setMicTesting(false);
    setMicTestLevel(0);
  }, []);

  const handleToggleMicTest = async () => {
    if (micTesting) {
      stopMicTest();
      return;
    }
    setMicTestError('');
    setMicTestDetected(false);

    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
        });
      } catch (err) {
        if (err?.name === 'OverconstrainedError' || err?.name === 'NotFoundError') {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } else {
          throw err;
        }
      }
      testStreamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      await ctx.resume();
      testCtxRef.current = ctx;

      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      setMicTesting(true);

      const loop = () => {
        if (!testStreamRef.current) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        const pct = Math.min(100, Math.round(rms * 380));
        setMicTestLevel(pct);
        if (pct >= 8) setMicTestDetected(true);
        testRafRef.current = requestAnimationFrame(loop);
      };
      testRafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      stopMicTest();
      setMicTestError(
        err?.name === 'NotAllowedError'
          ? 'მიკროფონის ნებართვა დაბლოკილია ბრაუზერში.'
          : 'მიკროფონი ვერ მოიძებნა ან მიუწვდომელია.',
      );
    }
  };

  return {
    micTesting,
    micTestLevel,
    micTestDetected,
    micTestError,
    stopMicTest,
    handleToggleMicTest,
    handlePlaySpeakerTest: playSpeakerTestTone,
  };
}
