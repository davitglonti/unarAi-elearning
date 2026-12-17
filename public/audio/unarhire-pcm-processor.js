/**
 * AudioWorkletProcessor that captures browser microphone audio (typically 48kHz or 44.1kHz),
 * downsamples to 16kHz mono 16-bit PCM (little-endian), and posts chunks (~100ms = 1600 samples)
 * along with RMS level to the main thread for UnarHire's Gemini Live WebSocket relay.
 */
class UnarHirePcmProcessor extends AudioWorkletProcessor {
    constructor() {
        super();
        this._sourceBuffer = [];
        this._targetSampleRate = 16000;
        // 100ms @ 16kHz = 1600 samples; hold enough source samples cleanly before flushing
        this._targetChunkSize = 1600;
        this._muted = false;
        this._noiseThresholdRms = 0.0018;
        this._hangoverFrames = 0;
        this._maxHangoverFrames = 6; // Keep ~600ms trailing speech frames so soft Georgian endings aren't clipped

        this.port.onmessage = (event) => {
            if (event?.data && typeof event.data.muted === 'boolean') {
                this._muted = event.data.muted;
            }
        };
    }

    process(inputs) {
        const input = inputs?.[0]?.[0];
        if (!input || input.length === 0) {
            return true;
        }

        if (this._muted) {
            this.port.postMessage({ type: 'level', rms: 0 });
            return true;
        }

        for (let i = 0; i < input.length; i += 1) {
            this._sourceBuffer.push(input[i]);
        }

        const ratio = sampleRate / this._targetSampleRate;
        const neededSourceSamples = Math.ceil(this._targetChunkSize * ratio);

        if (this._sourceBuffer.length >= neededSourceSamples) {
            const chunk = this._sourceBuffer.splice(0, neededSourceSamples);
            const pcm16 = new Int16Array(this._targetChunkSize);
            let sumSquares = 0;

            for (let i = 0; i < this._targetChunkSize; i += 1) {
                const start = Math.floor(i * ratio);
                const end = Math.min(chunk.length, Math.max(start + 1, Math.floor((i + 1) * ratio)));
                let acc = 0;
                for (let j = start; j < end; j += 1) {
                    acc += chunk[j];
                }
                const sample = Math.max(-1, Math.min(1, acc / (end - start)));
                sumSquares += sample * sample;
                pcm16[i] = sample < 0 ? Math.round(sample * 0x8000) : Math.round(sample * 0x7FFF);
            }

            const rms = Math.sqrt(sumSquares / this._targetChunkSize);
            if (rms >= this._noiseThresholdRms) {
                this._hangoverFrames = this._maxHangoverFrames;
            } else if (this._hangoverFrames > 0) {
                this._hangoverFrames -= 1;
            } else {
                // Gently attenuate quiet room hum during pauses without hard-zeroing soft consonants
                for (let i = 0; i < pcm16.length; i += 1) {
                    pcm16[i] = Math.round(pcm16[i] * 0.15);
                }
            }

            this.port.postMessage(
                { type: 'audio', buffer: pcm16.buffer, rms },
                [pcm16.buffer],
            );
        }

        return true;
    }
}

registerProcessor('unarhire-pcm-processor', UnarHirePcmProcessor);
