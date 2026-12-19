export function base64ToInt16Array(base64) {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
}

export function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function formatDuration(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export async function playSpeakerTestTone() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    await ctx.resume();

    const now = ctx.currentTime;
    const playTone = (freq, start, dur) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };
    playTone(523.25, now, 0.14);
    playTone(659.25, now + 0.13, 0.2);
    setTimeout(() => {
      try {
        ctx.close();
      } catch {}
    }, 600);
  } catch {}
}

export async function setupCallAudioPipeline({
  playbackCtxRef,
  micCtxRef,
  mediaStreamRef,
  workletNodeRef,
}) {
  // iOS Safari requirement: create & resume AudioContexts synchronously inside user click gesture
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const playbackCtx = new AudioCtx({ sampleRate: 24000 });
  await playbackCtx.resume();
  playbackCtxRef.current = playbackCtx;

  let micCtx;
  try {
    micCtx = new AudioCtx({ sampleRate: 16000 });
  } catch {
    micCtx = new AudioCtx();
  }
  await micCtx.resume();
  micCtxRef.current = micCtx;

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (micErr) {
    if (
      micErr?.name === 'OverconstrainedError' ||
      micErr?.name === 'NotFoundError' ||
      micErr?.name === 'ConstraintNotSatisfiedError'
    ) {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } else {
      throw micErr;
    }
  }
  mediaStreamRef.current = stream;

  await micCtx.audioWorklet.addModule('/audio/unarhire-pcm-processor.js?v=2');
  const source = micCtx.createMediaStreamSource(stream);
  const workletNode = new AudioWorkletNode(micCtx, 'unarhire-pcm-processor');
  workletNodeRef.current = workletNode;
  source.connect(workletNode);
  // Connect to silent destination gain=0 so Chrome/Safari keeps AudioWorklet active without feedback
  const silentGain = micCtx.createGain();
  silentGain.gain.value = 0;
  workletNode.connect(silentGain);
  silentGain.connect(micCtx.destination);

  return workletNode;
}

export function getMicStartErrorMessage(err) {
  const errName = err?.name || '';
  const rawMsg = err?.message || '';
  if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
    return 'მიკროფონზე წვდომა აუცილებელია ხმოვანი ინტერვიუს დასაწყებად (დაუშვით ბრაუზერის ნებართვა).';
  }
  if (
    errName === 'NotFoundError' ||
    errName === 'DevicesNotFoundError' ||
    rawMsg.toLowerCase().includes('device not found')
  ) {
    return 'თქვენს კომპიუტერზე აქტიური მიკროფონი ვერ მოიძებნა. შეაერთეთ მიკროფონი/ყურსასმენი ან ჩართეთ მიკროფონი Windows-ის Sound / Privacy პარამეტრებში (ან გატესტეთ ტელეფონიდან / ლეპტოპიდან).';
  }
  if (errName === 'NotReadableError' || errName === 'TrackStartError') {
    return 'მიკროფონს ამ წუთას სხვა პროგრამა იყენებს. დახურეთ Zoom/Discord/Meet და სცადეთ თავიდან.';
  }
  return rawMsg || 'ინტერვიუს დაწყება ვერ მოხერხდა.';
}
