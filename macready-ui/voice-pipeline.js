// MacReady Two-Way Voice Pipeline (Section 3)
// Always-listening VAD -> 16 kHz PCM WAV -> Lemonade Whisper STT ->
// Agent Zero (macready_bridge) -> Lemonade Kokoro TTS -> Web Audio AnalyserNode.
//
// Pure helpers (computeRms, encodeWav16k, stripMarkdownForSpeech) are also
// exported under CommonJS so they can be unit-tested directly with Node.

(function (root) {
    'use strict';

    /**
     * Compute root-mean-square amplitude of a Float32 PCM frame.
     */
    function computeRms(samples) {
        if (!samples || samples.length === 0) return 0;
        let sum = 0;
        for (let i = 0; i < samples.length; i++) {
            const s = samples[i];
            sum += s * s;
        }
        return Math.sqrt(sum / samples.length);
    }

    /**
     * Downsample Float32 mono audio to 16 kHz and encode as a 16-bit PCM WAV Uint8Array.
     */
    function encodeWav16k(floatChunks, inputSampleRate) {
        const targetRate = 16000;
        let totalLength = 0;
        for (let i = 0; i < floatChunks.length; i++) {
            totalLength += floatChunks[i].length;
        }
        const merged = new Float32Array(totalLength);
        let offset = 0;
        for (let i = 0; i < floatChunks.length; i++) {
            merged.set(floatChunks[i], offset);
            offset += floatChunks[i].length;
        }

        let resampled;
        if (inputSampleRate && inputSampleRate !== targetRate) {
            const ratio = inputSampleRate / targetRate;
            const outLen = Math.max(1, Math.floor(merged.length / ratio));
            resampled = new Float32Array(outLen);
            for (let i = 0; i < outLen; i++) {
                const start = Math.floor(i * ratio);
                const end = Math.min(merged.length, Math.floor((i + 1) * ratio));
                let acc = 0;
                let count = 0;
                for (let j = start; j < end; j++) {
                    acc += merged[j];
                    count++;
                }
                resampled[i] = count > 0 ? acc / count : merged[Math.min(start, merged.length - 1)];
            }
        } else {
            resampled = merged;
        }

        const dataBytes = resampled.length * 2;
        const buffer = new ArrayBuffer(44 + dataBytes);
        const view = new DataView(buffer);

        function writeStr(pos, str) {
            for (let i = 0; i < str.length; i++) {
                view.setUint8(pos + i, str.charCodeAt(i));
            }
        }

        writeStr(0, 'RIFF');
        view.setUint32(4, 36 + dataBytes, true);
        writeStr(8, 'WAVE');
        writeStr(12, 'fmt ');
        view.setUint32(16, 16, true);          // PCM chunk size
        view.setUint16(20, 1, true);           // PCM format
        view.setUint16(22, 1, true);           // Mono
        view.setUint32(24, targetRate, true);  // Sample rate
        view.setUint32(28, targetRate * 2, true); // Byte rate
        view.setUint16(32, 2, true);           // Block align
        view.setUint16(34, 16, true);          // Bits per sample
        writeStr(36, 'data');
        view.setUint32(40, dataBytes, true);

        let byteOffset = 44;
        for (let i = 0; i < resampled.length; i++) {
            const clamped = Math.max(-1, Math.min(1, resampled[i]));
            view.setInt16(byteOffset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
            byteOffset += 2;
        }

        return new Uint8Array(buffer);
    }

    /**
     * Clean Markdown and code blocks so Kokoro TTS reads natural prose.
     */
    function stripMarkdownForSpeech(text) {
        if (!text) return '';
        return String(text)
            .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
            .replace(/`([^`]+)`/g, '$1')
            .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
            .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
            .replace(/https?:\/\/\S+/g, '')
            .replace(/^#{1,6}\s+/gm, '')
            .replace(/[*_~]+/g, '')
            .replace(/^\s*[-+•]\s+/gm, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    /**
     * Filter out Whisper silence/hallucination artifacts.
     */
    function isNoiseTranscript(text) {
        const cleaned = String(text || '').trim();
        if (cleaned.length < 2) return true;
        if (/^(\[.*?\]|\(.*?\)|\.+|,+|\?+)$/.test(cleaned)) return true;
        if (/^(thank you\.?|thanks for watching\.?|you)$/i.test(cleaned)) return true;
        return false;
    }

    class MacReadyVoicePipeline {
        constructor({ macreadyAPI, log, onStateChange, onTranscript, onLogs, onResponse, onError }) {
            this.api = macreadyAPI;
            this.log = log || (() => {});
            this.onStateChange = onStateChange || (() => {});
            this.onTranscript = onTranscript || (() => {});
            this.onLogs = onLogs || (() => {});
            this.onResponse = onResponse || (() => {});
            this.onError = onError || (() => {});

            this.audioCtx = null;
            this.analyser = null;
            this.micAnalyserGain = null;
            this.micStream = null;
            this.micSource = null;
            this.processor = null;
            this.silentSink = null;

            this.ttsSource = null;
            this.muted = false;
            this.state = 'idle'; // idle | muted | listening | hearing | transcribing | thinking | speaking
            this.turnId = 0;
            this.pollTimer = null;
            this.lastLogLength = 0;
            this.lastSpokenResponse = '';

            // VAD parameters
            this.speechThreshold = 0.018;
            this.silenceThreshold = 0.011;
            this.minSpeechMs = 150;
            this.silenceDurationMs = 1200;
            this.maxUtteranceMs = 20000;
            this.preBufferMaxFrames = 5; // ~400ms at 4096/48kHz

            this.preBuffer = [];
            this.utteranceChunks = [];
            this.isSpeakingUser = false;
            this.speechStartTime = 0;
            this.lastVoiceTime = 0;
        }

        setState(next) {
            if (this.state === next) return;
            this.state = next;
            this._updateMicGate();
            this.onStateChange(next);
        }

        _updateMicGate() {
            if (!this.micAnalyserGain || !this.audioCtx) return;
            // Route mic into the visual analyser ONLY when actively listening/hearing.
            // During thinking/speaking/muted, gate mic off so the sphere reacts to TTS instead.
            const open = !this.muted && (this.state === 'listening' || this.state === 'hearing');
            this.micAnalyserGain.gain.setTargetAtTime(open ? 1.0 : 0.0, this.audioCtx.currentTime, 0.03);
        }

        setMuted(muted) {
            this.muted = Boolean(muted);
            this._resetVadBuffers();
            if (this.muted) {
                if (this.state === 'idle' || this.state === 'listening' || this.state === 'hearing') {
                    this.setState('muted');
                }
            } else {
                if (this.state === 'muted' || this.state === 'idle') {
                    this.setState(this.micStream ? 'listening' : 'idle');
                }
            }
            this._updateMicGate();
        }

        _resetVadBuffers() {
            this.preBuffer = [];
            this.utteranceChunks = [];
            this.isSpeakingUser = false;
            this.speechStartTime = 0;
            this.lastVoiceTime = 0;
        }

        /**
         * Start always-listening microphone capture wired into the shared AudioContext + AnalyserNode.
         */
        async start(audioCtx, analyser, deviceId) {
            this.stopMic();
            this.audioCtx = audioCtx;
            this.analyser = analyser;

            if (this.audioCtx.state === 'suspended') {
                await this.audioCtx.resume();
            }

            const audioConstraints = (deviceId && deviceId !== 'default' && deviceId !== 'system')
                ? {
                    deviceId: { exact: deviceId },
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
                : {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                };

            this.micStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
            this.micSource = this.audioCtx.createMediaStreamSource(this.micStream);

            // Visual branch: mic -> micAnalyserGain -> shared analyser (never to speakers!)
            this.micAnalyserGain = this.audioCtx.createGain();
            this.micAnalyserGain.gain.value = this.muted ? 0.0 : 1.0;
            this.micSource.connect(this.micAnalyserGain);
            this.micAnalyserGain.connect(this.analyser);

            // VAD & capture branch: mic -> ScriptProcessorNode -> 0-gain sink
            this.processor = this.audioCtx.createScriptProcessor(4096, 1, 1);
            this.silentSink = this.audioCtx.createGain();
            this.silentSink.gain.value = 0.0;

            this.processor.onaudioprocess = (ev) => this._onAudioFrame(ev.inputBuffer.getChannelData(0));
            this.micSource.connect(this.processor);
            this.processor.connect(this.silentSink);
            this.silentSink.connect(this.audioCtx.destination);

            this._resetVadBuffers();
            this.setState(this.muted ? 'muted' : 'listening');
            this.log('INFO', 'MacReady voice pipeline started (always-listening VAD)');
        }

        stopMic() {
            if (this.processor) {
                this.processor.onaudioprocess = null;
                try { this.processor.disconnect(); } catch (_e) {}
                this.processor = null;
            }
            if (this.micAnalyserGain) {
                try { this.micAnalyserGain.disconnect(); } catch (_e) {}
                this.micAnalyserGain = null;
            }
            if (this.micSource) {
                try { this.micSource.disconnect(); } catch (_e) {}
                this.micSource = null;
            }
            if (this.silentSink) {
                try { this.silentSink.disconnect(); } catch (_e) {}
                this.silentSink = null;
            }
            if (this.micStream) {
                this.micStream.getTracks().forEach((t) => t.stop());
                this.micStream = null;
            }
            this._resetVadBuffers();
        }

        _onAudioFrame(channelData) {
            // Only listen when unmuted and not busy with an active turn/TTS
            if (this.muted || (this.state !== 'listening' && this.state !== 'hearing')) {
                return;
            }

            const frame = new Float32Array(channelData.length);
            frame.set(channelData);
            const rms = computeRms(frame);
            const now = performance.now();

            if (!this.isSpeakingUser) {
                this.preBuffer.push(frame);
                if (this.preBuffer.length > this.preBufferMaxFrames) {
                    this.preBuffer.shift();
                }

                if (rms >= this.speechThreshold) {
                    this.isSpeakingUser = true;
                    this.speechStartTime = now;
                    this.lastVoiceTime = now;
                    this.utteranceChunks = this.preBuffer.slice();
                    this.preBuffer = [];
                    this.setState('hearing');
                }
            } else {
                this.utteranceChunks.push(frame);
                if (rms >= this.silenceThreshold) {
                    this.lastVoiceTime = now;
                }

                const elapsed = now - this.speechStartTime;
                const silentFor = now - this.lastVoiceTime;
                if (silentFor >= this.silenceDurationMs || elapsed >= this.maxUtteranceMs) {
                    const chunks = this.utteranceChunks;
                    const duration = elapsed;
                    this._resetVadBuffers();

                    if (duration < this.minSpeechMs) {
                        this.setState(this.muted ? 'muted' : 'listening');
                        return;
                    }
                    this._handleUtterance(chunks, this.audioCtx.sampleRate);
                }
            }
        }

        async _handleUtterance(chunks, sampleRate) {
            const myTurn = ++this.turnId;
            this.setState('transcribing');

            try {
                const wavBytes = encodeWav16k(chunks, sampleRate);
                const stt = await this.api.transcribe(wavBytes, {
                    mimeType: 'audio/wav',
                    filename: 'speech.wav'
                });
                if (myTurn !== this.turnId) return;

                if (!stt.ok) {
                    if (stt.error !== 'muted') {
                        this.log('WARN', `STT failed: ${stt.error}`);
                        this.onError(`STT: ${stt.error}`);
                    }
                    this.setState(this.muted ? 'muted' : 'listening');
                    return;
                }

                const text = (stt.data && stt.data.text) || '';
                if (isNoiseTranscript(text)) {
                    this.setState(this.muted ? 'muted' : 'listening');
                    return;
                }

                this.onTranscript(text);
                await this.sendTextTurn(text, myTurn);
            } catch (err) {
                if (myTurn !== this.turnId) return;
                this.log('ERROR', `Utterance handling error: ${err.message}`);
                this.onError(err.message);
                this.setState(this.muted ? 'muted' : 'listening');
            }
        }

        /**
         * Send a user message (from voice or text HUD) to Agent Zero and speak the reply.
         */
        async sendTextTurn(text, existingTurnId) {
            const myTurn = existingTurnId !== undefined ? existingTurnId : ++this.turnId;
            this.stopPlayback();
            this._clearPoll();
            this.setState('thinking');

            const preStatus = await this.api.status(0);
            if (myTurn !== this.turnId) return;
            this.lastLogLength = (preStatus.ok && preStatus.data) ? preStatus.data.log_length : 0;

            const chat = await this.api.chat(text);
            if (myTurn !== this.turnId) return;
            if (!chat.ok) {
                this.log('ERROR', `Chat failed: ${chat.error}`);
                this.onError(`Agent Zero: ${chat.error}`);
                this.setState(this.muted ? 'muted' : 'listening');
                return;
            }

            const pollStart = Date.now();
            const maxPollMs = 300000; // 5 minutes max for complex tool turns

            const pollOnce = async () => {
                if (myTurn !== this.turnId) return;
                if (Date.now() - pollStart > maxPollMs) {
                    this.onError('Agent Zero response timed out');
                    this.setState(this.muted ? 'muted' : 'listening');
                    return;
                }

                const st = await this.api.status(this.lastLogLength);
                if (myTurn !== this.turnId) return;

                if (!st.ok) {
                    this.onError(`Status error: ${st.error}`);
                    this.setState(this.muted ? 'muted' : 'listening');
                    return;
                }

                const data = st.data || {};
                if (Array.isArray(data.logs) && data.logs.length > 0) {
                    this.onLogs(data.logs);
                }
                if (typeof data.log_length === 'number') {
                    this.lastLogLength = data.log_length;
                }

                if (!data.running) {
                    const reply = data.latest_response;
                    if (reply && reply !== this.lastSpokenResponse) {
                        this.lastSpokenResponse = reply;
                        this.onResponse(reply);
                        await this.speakText(reply, myTurn);
                    } else {
                        this.setState(this.muted ? 'muted' : 'listening');
                    }
                    return;
                }

                this.pollTimer = setTimeout(pollOnce, 1000);
            };

            this.pollTimer = setTimeout(pollOnce, 900);
        }

        async speakText(rawText, existingTurnId) {
            const myTurn = existingTurnId !== undefined ? existingTurnId : this.turnId;
            const spoken = stripMarkdownForSpeech(rawText);
            if (!spoken) {
                this.setState(this.muted ? 'muted' : 'listening');
                return;
            }

            this.setState('speaking');
            try {
                const tts = await this.api.speak(spoken);
                if (myTurn !== this.turnId) return;
                if (!tts.ok || !tts.data || !tts.data.audio) {
                    this.log('WARN', `TTS failed: ${tts.error}`);
                    this.onError(`TTS: ${tts.error}`);
                    this.setState(this.muted ? 'muted' : 'listening');
                    return;
                }

                if (!this.audioCtx) {
                    this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
                }
                if (this.audioCtx.state === 'suspended') {
                    await this.audioCtx.resume();
                }

                // Clone into a fresh ArrayBuffer since decodeAudioData detaches its input
                const bytes = tts.data.audio;
                const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
                const audioBuffer = await this.audioCtx.decodeAudioData(copy);
                if (myTurn !== this.turnId) return;

                this.stopPlayback();
                const source = this.audioCtx.createBufferSource();
                source.buffer = audioBuffer;

                // Route TTS to both the shared AnalyserNode (visuals) and speakers in parallel.
                // Keeping analyser disconnected from destination makes mic feedback impossible.
                if (this.analyser) {
                    source.connect(this.analyser);
                }
                source.connect(this.audioCtx.destination);

                this.ttsSource = source;
                source.onended = () => {
                    if (this.ttsSource === source) {
                        this.ttsSource = null;
                        if (myTurn === this.turnId) {
                            this.setState(this.muted ? 'muted' : 'listening');
                        }
                    }
                };
                source.start(0);
            } catch (err) {
                if (myTurn !== this.turnId) return;
                this.log('ERROR', `TTS playback error: ${err.message}`);
                this.onError(`Playback: ${err.message}`);
                this.setState(this.muted ? 'muted' : 'listening');
            }
        }

        stopPlayback() {
            if (this.ttsSource) {
                try {
                    this.ttsSource.onended = null;
                    this.ttsSource.stop();
                    this.ttsSource.disconnect();
                } catch (_e) {}
                this.ttsSource = null;
            }
        }

        _clearPoll() {
            if (this.pollTimer) {
                clearTimeout(this.pollTimer);
                this.pollTimer = null;
            }
        }

        /**
         * Immediately cancel any active turn, polling, or TTS playback.
         */
        interrupt() {
            this.turnId++;
            this._clearPoll();
            this.stopPlayback();
            this._resetVadBuffers();
            this.setState(this.muted ? 'muted' : (this.micStream ? 'listening' : 'idle'));
        }

        resetConversation() {
            this.lastLogLength = 0;
            this.lastSpokenResponse = '';
            this.interrupt();
        }
    }

    const exported = {
        computeRms,
        encodeWav16k,
        stripMarkdownForSpeech,
        isNoiseTranscript,
        MacReadyVoicePipeline
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = exported;
    } else {
        root.MacReadyVoice = exported;
    }
})(typeof window !== 'undefined' ? window : globalThis);
