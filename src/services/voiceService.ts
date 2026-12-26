/**
 * Voice services for both:
 * 1) Real Web Speech API STT/TTS fallback (broad mobile & desktop compatibility)
 * 2) Direct Gemini Live API WebSocket audio session (16kHz PCM in / 24kHz PCM out)
 */

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionResultEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    [index: number]: { transcript: string };
  }>;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) return [];
  return window.speechSynthesis.getVoices();
}

/**
 * Strips markdown symbols so read-aloud TTS sounds natural.
 */
export function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>|]+/g, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function speakText(
  text: string,
  options: { voiceName?: string; rate?: number; lang?: string; onEnd?: () => void; onStart?: () => void } = {}
): void {
  if (!isSpeechSynthesisSupported()) {
    options.onEnd?.();
    return;
  }
  stopSpeaking();
  const clean = stripMarkdownForSpeech(text);
  if (!clean) {
    options.onEnd?.();
    return;
  }

  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.rate = Math.min(2, Math.max(0.5, options.rate ?? 1));
  if (options.lang) {
    utterance.lang = options.lang;
  }
  if (options.voiceName) {
    const match = getAvailableVoices().find((v) => v.name === options.voiceName);
    if (match) utterance.voice = match;
  }
  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = () => options.onEnd?.();
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}

export function createSpeechRecognizer(
  lang: string,
  callbacks: {
    onInterim: (text: string) => void;
    onFinal: (text: string) => void;
    onError: (message: string) => void;
    onEnd: () => void;
  }
): SpeechRecognitionInstance | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;

  const rec = new Ctor();
  rec.continuous = false;
  rec.interimResults = true;
  rec.lang = lang || 'en-US';

  let lastFinal = '';
  rec.onresult = (ev) => {
    let interim = '';
    let finalText = '';
    for (let i = 0; i < ev.results.length; i++) {
      const res = ev.results[i];
      if (res.isFinal) {
        finalText += res[0].transcript;
      } else {
        interim += res[0].transcript;
      }
    }
    if (interim) callbacks.onInterim(interim);
    if (finalText && finalText !== lastFinal) {
      lastFinal = finalText;
      callbacks.onFinal(finalText.trim());
    }
  };
  rec.onerror = (ev) => {
    callbacks.onError(ev.error || 'Speech recognition error');
  };
  rec.onend = () => callbacks.onEnd();
  return rec;
}

/**
 * Helper to encode Float32 PCM audio (-1..1) into Int16 base64 for Gemini Live API.
 */
function float32ToPcm16Base64(input: Float32Array): string {
  const bytes = new Uint8Array(input.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToFloat32Pcm(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  const view = new DataView(bytes.buffer);
  const samples = new Float32Array(Math.floor(len / 2));
  for (let i = 0; i < samples.length; i++) {
    samples[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return samples;
}

export interface LiveVoiceSession {
  setMuted: (muted: boolean) => void;
  close: () => void;
}

export interface LiveVoiceCallbacks {
  onStatus: (status: 'connecting' | 'listening' | 'thinking' | 'speaking' | 'error' | 'closed') => void;
  onUserTranscript: (text: string) => void;
  onModelTranscript: (text: string) => void;
  onAudioLevel: (level: number) => void;
  onError: (reason: string) => void;
}

/**
 * Opens a real Gemini Live API WebSocket session directly to Google's
 * BidiGenerateContent endpoint using the user's own API key.
 */
export async function connectGeminiLiveSession(
  apiKey: string,
  modelId: string,
  systemInstruction: string,
  callbacks: LiveVoiceCallbacks
): Promise<LiveVoiceSession> {
  callbacks.onStatus('connecting');

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(apiKey.trim())}`;
  const ws = new WebSocket(wsUrl);

  const inputCtx = new AudioContext({ sampleRate: 16000 });
  const outputCtx = new AudioContext({ sampleRate: 24000 });
  let nextPlayTime = outputCtx.currentTime;
  let activeSources: AudioBufferSourceNode[] = [];
  let muted = false;
  let closed = false;

  const sourceNode = inputCtx.createMediaStreamSource(stream);
  const analyser = inputCtx.createAnalyser();
  analyser.fftSize = 256;
  const processor = inputCtx.createScriptProcessor(4096, 1, 1);

  sourceNode.connect(analyser);
  analyser.connect(processor);
  processor.connect(inputCtx.destination);

  const levelData = new Uint8Array(analyser.frequencyBinCount);
  let levelRaf = 0;

  const pumpLevel = () => {
    if (closed) return;
    analyser.getByteFrequencyData(levelData);
    let sum = 0;
    for (let i = 0; i < levelData.length; i++) sum += levelData[i];
    const norm = Math.min(1, sum / (levelData.length * 140));
    callbacks.onAudioLevel(muted ? 0.04 : norm);
    levelRaf = requestAnimationFrame(pumpLevel);
  };
  pumpLevel();

  const stopQueuedAudio = () => {
    for (const s of activeSources) {
      try {
        s.stop();
      } catch {
        // Ignore
      }
    }
    activeSources = [];
    nextPlayTime = outputCtx.currentTime;
  };

  ws.onopen = () => {
    ws.send(
      JSON.stringify({
        setup: {
          model: `models/${modelId}`,
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Zephyr' },
              },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          ...(systemInstruction.trim()
            ? { systemInstruction: { parts: [{ text: systemInstruction.trim() }] } }
            : {}),
        },
      })
    );
    callbacks.onStatus('listening');
  };

  processor.onaudioprocess = (ev) => {
    if (closed || muted || ws.readyState !== WebSocket.OPEN) return;
    const pcmBase64 = float32ToPcm16Base64(ev.inputBuffer.getChannelData(0));
    ws.send(
      JSON.stringify({
        realtimeInput: {
          audio: { data: pcmBase64, mimeType: 'audio/pcm;rate=16000' },
        },
      })
    );
  };

  ws.onmessage = async (ev) => {
    try {
      const raw = ev.data instanceof Blob ? await ev.data.text() : String(ev.data);
      const msg = JSON.parse(raw);
      const serverContent = msg.serverContent;
      if (!serverContent) return;

      if (serverContent.interrupted) {
        stopQueuedAudio();
        callbacks.onStatus('listening');
      }

      if (serverContent.inputTranscription?.text) {
        callbacks.onUserTranscript(serverContent.inputTranscription.text);
      }
      if (serverContent.outputTranscription?.text) {
        callbacks.onModelTranscript(serverContent.outputTranscription.text);
      }

      const parts = serverContent.modelTurn?.parts ?? [];
      for (const part of parts) {
        if (part.inlineData?.data && String(part.inlineData?.mimeType || '').includes('pcm')) {
          callbacks.onStatus('speaking');
          const samples = base64ToFloat32Pcm(part.inlineData.data);
          const buf = outputCtx.createBuffer(1, samples.length, 24000);
          buf.getChannelData(0).set(samples);
          const node = outputCtx.createBufferSource();
          node.buffer = buf;
          node.connect(outputCtx.destination);
          const startAt = Math.max(outputCtx.currentTime, nextPlayTime);
          node.start(startAt);
          nextPlayTime = startAt + buf.duration;
          activeSources.push(node);
          node.onended = () => {
            activeSources = activeSources.filter((x) => x !== node);
            if (activeSources.length === 0 && !closed) {
              callbacks.onStatus('listening');
            }
          };
        }
      }

      if (serverContent.turnComplete && activeSources.length === 0) {
        callbacks.onStatus('listening');
      }
    } catch {
      // Ignore malformed frames
    }
  };

  ws.onerror = () => {
    if (!closed) {
      callbacks.onError('Gemini Live API is unavailable for this API key or model.');
      callbacks.onStatus('error');
    }
  };

  ws.onclose = (ev) => {
    if (!closed) {
      if (ev.code !== 1000 && ev.code !== 1005) {
        callbacks.onError('Live session closed by server. Switching to standard voice mode.');
        callbacks.onStatus('error');
      } else {
        callbacks.onStatus('closed');
      }
    }
  };

  return {
    setMuted: (m: boolean) => {
      muted = m;
    },
    close: () => {
      closed = true;
      cancelAnimationFrame(levelRaf);
      stopQueuedAudio();
      try {
        processor.disconnect();
        sourceNode.disconnect();
        stream.getTracks().forEach((t) => t.stop());
      } catch {
        // Ignore
      }
      try {
        ws.close();
      } catch {
        // Ignore
      }
      try {
        void inputCtx.close();
        void outputCtx.close();
      } catch {
        // Ignore
      }
    },
  };
}
