import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Square } from 'lucide-react';
import {
  DEFAULT_TOOL_OPTIONS,
  type AppSettings,
  type ChatMessage,
  type GeminiModelInfo,
} from '../types';
import { streamChatResponse } from '../services/geminiService';
import {
  connectGeminiLiveSession,
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  speakText,
  stopSpeaking,
  type LiveVoiceSession,
} from '../services/voiceService';
import { detectTextDirection } from '../utils/rtl';

interface VoiceModeProps {
  open: boolean;
  apiKey: string;
  selectedModel: GeminiModelInfo | null;
  liveModel: GeminiModelInfo | null;
  settings: AppSettings;
  onClose: () => void;
  onSaveTurn?: (userText: string, modelText: string) => void;
}

type VoiceStatus = 'connecting' | 'listening' | 'thinking' | 'speaking' | 'muted' | 'error';

export const VoiceMode: React.FC<VoiceModeProps> = ({
  open,
  apiKey,
  selectedModel,
  liveModel,
  settings,
  onClose,
  onSaveTurn,
}) => {
  const [mode, setMode] = useState<'live' | 'fallback'>('fallback');
  const [status, setStatus] = useState<VoiceStatus>('connecting');
  const [muted, setMuted] = useState(false);
  const [level, setLevel] = useState(0.08);
  const [userTranscript, setUserTranscript] = useState('');
  const [modelTranscript, setModelTranscript] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const liveSessionRef = useRef<LiveVoiceSession | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const historyRef = useRef<ChatMessage[]>([]);
  const mountedRef = useRef(true);
  const mutedRef = useRef(false);
  const recognizerRef = useRef<ReturnType<typeof createSpeechRecognizer>>(null);
  const modeRef = useRef<'live' | 'fallback'>('fallback');
  const levelRafRef = useRef<number>(0);

  useEffect(() => {
    mutedRef.current = muted;
    liveSessionRef.current?.setMuted(muted);
  }, [muted]);

  const stopAll = useCallback(() => {
    cancelAnimationFrame(levelRafRef.current);
    abortRef.current?.abort();
    abortRef.current = null;
    try {
      recognizerRef.current?.abort();
    } catch {
      // Ignore
    }
    recognizerRef.current = null;
    liveSessionRef.current?.close();
    liveSessionRef.current = null;
    stopSpeaking();
  }, []);

  const startFallbackListen = useCallback(() => {
    if (!mountedRef.current || mutedRef.current) return;
    if (!isSpeechRecognitionSupported()) {
      setStatus('error');
      setNotice('Speech recognition is not supported in this browser. Try Chrome on Android or desktop.');
      return;
    }

    const langCode =
      settings.language === 'fa' ? 'fa-IR' : settings.language === 'ar' ? 'ar-SA' : 'en-US';

    setStatus('listening');
    const rec = createSpeechRecognizer(langCode, {
      onInterim: (text) => {
        if (!mountedRef.current) return;
        setUserTranscript(text);
        setLevel(0.45 + Math.random() * 0.35);
      },
      onFinal: async (finalText) => {
        if (!mountedRef.current || !finalText.trim()) return;
        setUserTranscript(finalText);
        setModelTranscript('');
        setStatus('thinking');

        if (!selectedModel) {
          setStatus('error');
          setNotice('No chat model selected.');
          return;
        }

        const userMsg: ChatMessage = {
          id: `v_u_${Date.now()}`,
          role: 'user',
          text: finalText,
          createdAt: Date.now(),
        };
        historyRef.current = [...historyRef.current, userMsg];

        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        try {
          const result = await streamChatResponse({
            apiKey,
            model: selectedModel,
            messages: historyRef.current,
            settings: {
              ...settings,
              systemInstruction: [
                settings.systemInstruction,
                'Keep spoken voice responses clear, concise, and conversational without heavy markdown tables.',
              ]
                .filter(Boolean)
                .join('\n'),
            },
            tools: DEFAULT_TOOL_OPTIONS,
            signal: controller.signal,
            callbacks: {
              onChunk: (_delta, acc) => {
                if (mountedRef.current) setModelTranscript(acc);
              },
            },
          });

          if (!mountedRef.current) return;
          const reply = result.text.trim();
          if (reply) {
            historyRef.current = [
              ...historyRef.current,
              {
                id: `v_m_${Date.now()}`,
                role: 'model',
                text: reply,
                modelId: selectedModel.id,
                createdAt: Date.now(),
              },
            ];
            onSaveTurn?.(finalText, reply);
            setStatus('speaking');
            speakText(reply, {
              voiceName: settings.voiceName,
              rate: settings.speechRate,
              lang: langCode,
              onEnd: () => {
                if (mountedRef.current && modeRef.current === 'fallback' && !mutedRef.current) {
                  setTimeout(() => startFallbackListen(), 250);
                }
              },
            });
          } else {
            startFallbackListen();
          }
        } catch (err) {
          if (controller.signal.aborted || !mountedRef.current) return;
          const msg = err && typeof err === 'object' && 'message' in err ? String(err.message) : 'Voice request failed.';
          setNotice(msg);
          setStatus('error');
        }
      },
      onError: (err) => {
        if (!mountedRef.current || modeRef.current !== 'fallback') return;
        if (err === 'no-speech') {
          if (!mutedRef.current) setTimeout(() => startFallbackListen(), 300);
          return;
        }
        if (err === 'not-allowed') {
          setNotice('Microphone permission denied. Please allow microphone access to use Voice Mode.');
          setStatus('error');
        }
      },
      onEnd: () => {
        recognizerRef.current = null;
      },
    });

    recognizerRef.current = rec;
    try {
      rec?.start();
    } catch {
      // Ignore already started
    }
  }, [apiKey, onSaveTurn, selectedModel, settings]);

  useEffect(() => {
    if (!open) return;
    mountedRef.current = true;
    setUserTranscript('');
    setModelTranscript('');
    setNotice(null);
    setMuted(false);
    mutedRef.current = false;
    historyRef.current = [];

    const start = async () => {
      if (settings.preferLiveApi && liveModel) {
        modeRef.current = 'live';
        setMode('live');
        try {
          const session = await connectGeminiLiveSession(
            apiKey,
            liveModel.id,
            settings.systemInstruction,
            {
              onStatus: (s) => {
                if (!mountedRef.current) return;
                if (s === 'closed') return;
                setStatus(s);
              },
              onUserTranscript: (text) => {
                if (mountedRef.current) setUserTranscript(text);
              },
              onModelTranscript: (text) => {
                if (mountedRef.current) setModelTranscript((prev) => prev + text);
              },
              onAudioLevel: (lvl) => {
                if (mountedRef.current) setLevel(lvl);
              },
              onError: (reason) => {
                if (!mountedRef.current) return;
                liveSessionRef.current?.close();
                liveSessionRef.current = null;
                setNotice(`${reason} Using standard voice mode (STT + Gemini + TTS).`);
                modeRef.current = 'fallback';
                setMode('fallback');
                startFallbackListen();
              },
            }
          );
          if (!mountedRef.current) {
            session.close();
            return;
          }
          liveSessionRef.current = session;
          return;
        } catch {
          if (!mountedRef.current) return;
          setNotice('Live API unavailable for this key/device. Using standard voice mode (STT + Gemini + TTS).');
        }
      } else {
        setNotice('Standard voice mode (Speech-to-Text + Gemini + Text-to-Speech).');
      }

      modeRef.current = 'fallback';
      setMode('fallback');
      startFallbackListen();
    };

    void start();

    return () => {
      mountedRef.current = false;
      stopAll();
    };
  }, [open, apiKey, liveModel, settings.preferLiveApi, settings.systemInstruction, startFallbackListen, stopAll]);

  // Subtle animated waveform pulse during thinking/speaking in fallback mode
  useEffect(() => {
    if (!open || mode !== 'fallback') return;
    let tick = 0;
    const loop = () => {
      tick += 0.14;
      if (status === 'speaking') {
        setLevel(0.42 + Math.abs(Math.sin(tick * 1.8)) * 0.48);
      } else if (status === 'thinking') {
        setLevel(0.28 + Math.abs(Math.sin(tick * 1.1)) * 0.22);
      } else if (status === 'listening' && !muted) {
        setLevel(0.14 + Math.abs(Math.sin(tick * 0.7)) * 0.16);
      } else {
        setLevel(0.05);
      }
      levelRafRef.current = requestAnimationFrame(loop);
    };
    levelRafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(levelRafRef.current);
  }, [open, mode, status, muted]);

  if (!open) return null;

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    mutedRef.current = next;
    if (mode === 'fallback') {
      if (next) {
        try {
          recognizerRef.current?.abort();
        } catch {
          // Ignore
        }
        stopSpeaking();
        setStatus('muted');
      } else {
        startFallbackListen();
      }
    } else {
      setStatus(next ? 'muted' : 'listening');
    }
  };

  const handleInterrupt = () => {
    stopSpeaking();
    abortRef.current?.abort();
    if (mode === 'fallback' && !muted) {
      startFallbackListen();
    }
  };

  const statusLabel =
    status === 'connecting'
      ? 'Connecting...'
      : status === 'listening'
        ? 'Listening'
        : status === 'thinking'
          ? 'Thinking...'
          : status === 'speaking'
            ? 'Speaking'
            : status === 'muted'
              ? 'Microphone muted'
              : 'Voice paused';

  const orbScale = 1 + level * 0.34;
  const barMultipliers = [0.45, 0.78, 1.0, 0.85, 0.52, 0.92, 0.6];

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-[#090B12] text-white pt-safe pb-safe px-6 overflow-hidden">
      {/* Ambient gradient backdrop */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full blur-3xl opacity-35 transition-transform duration-200"
        style={{
          transform: `translate(-50%, -50%) scale(${0.92 + level * 0.4})`,
          background:
            status === 'speaking'
              ? 'radial-gradient(circle, rgba(168,85,247,0.6) 0%, rgba(79,124,255,0.4) 50%, transparent 72%)'
              : status === 'thinking'
                ? 'radial-gradient(circle, rgba(99,102,241,0.65) 0%, rgba(56,189,248,0.35) 50%, transparent 72%)'
                : 'radial-gradient(circle, rgba(79,124,255,0.55) 0%, rgba(124,92,255,0.35) 50%, transparent 72%)',
        }}
      />

      {/* Header */}
      <div className="relative z-10 pt-5 text-center">
        <p className="text-sm font-semibold text-white/95">
          {mode === 'live' ? 'Gemini Live Voice' : 'Standard Voice Mode'}
        </p>
        <p className="mt-1 text-xs text-white/55">
          {mode === 'live' && liveModel ? liveModel.displayName : selectedModel?.displayName || 'Gemini'}
        </p>
        {notice && (
          <p className="mt-2.5 text-xs text-amber-200/85 max-w-sm mx-auto leading-relaxed">
            {notice}
          </p>
        )}
      </div>

      {/* Central glowing orb & waveform */}
      <div className="relative z-10 flex flex-col items-center justify-center flex-1">
        <div
          className="relative w-44 h-44 sm:w-52 sm:h-52 rounded-full flex items-center justify-center transition-transform duration-150 ease-out"
          style={{ transform: `scale(${orbScale})` }}
        >
          <div
            className="absolute inset-0 rounded-full blur-2xl opacity-65"
            style={{
              background: 'linear-gradient(135deg, #4F7CFF 0%, #7C5CFF 50%, #C084FC 100%)',
            }}
          />
          <div
            className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-full shadow-2xl border border-white/25 flex items-center justify-center"
            style={{
              background:
                'radial-gradient(circle at 35% 30%, #93C5FD 0%, #6366F1 45%, #3B0764 100%)',
            }}
          >
            {/* Reactive waveform bars */}
            <div className="flex items-center gap-1.5 h-12">
              {barMultipliers.map((mult, i) => (
                <span
                  key={i}
                  className="w-1.5 rounded-full bg-white/90 transition-all duration-100"
                  style={{
                    height: `${Math.max(8, Math.round(12 + level * 36 * mult))}px`,
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        <p className="mt-8 text-sm font-medium text-white/85">{statusLabel}</p>

        {/* Live transcript preview */}
        <div className="mt-5 w-full max-w-md min-h-[76px] text-center space-y-2 px-2">
          {userTranscript && (
            <p
              dir={detectTextDirection(userTranscript)}
              className="text-xs text-white/60 line-clamp-2"
            >
              “{userTranscript}”
            </p>
          )}
          {modelTranscript && (
            <p
              dir={detectTextDirection(modelTranscript)}
              className="text-sm leading-relaxed text-white/95 line-clamp-3"
            >
              {modelTranscript}
            </p>
          )}
        </div>
      </div>

      {/* Bottom controls */}
      <div className="relative z-10 pb-8 flex items-center justify-center gap-5">
        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
          className={`w-16 h-16 rounded-full flex items-center justify-center transition active:scale-95 cursor-pointer ${
            muted
              ? 'bg-white text-slate-900'
              : 'bg-white/12 text-white hover:bg-white/20 border border-white/15'
          }`}
        >
          {muted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
        </button>

        {status === 'speaking' && (
          <button
            type="button"
            onClick={handleInterrupt}
            aria-label="Stop speaking"
            className="w-16 h-16 rounded-full bg-indigo-500/30 border border-indigo-400/50 text-white flex items-center justify-center hover:bg-indigo-500/45 active:scale-95 transition cursor-pointer"
          >
            <Square className="w-5 h-5 fill-current" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            stopAll();
            onClose();
          }}
          aria-label="End voice conversation"
          className="w-16 h-16 rounded-full bg-rose-600 text-white flex items-center justify-center hover:bg-rose-700 active:scale-95 transition shadow-lg shadow-rose-900/40 cursor-pointer"
        >
          <PhoneOff className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
};
