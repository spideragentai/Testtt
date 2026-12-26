import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, WifiOff } from 'lucide-react';
import {
  DEFAULT_TOOL_OPTIONS,
  type AppError,
  type AppSettings,
  type Attachment,
  type ChatMessage,
  type Conversation,
  type GeminiModelInfo,
  type KeyStorageMode,
  type ToolOptions,
} from './types';
import { getTranslations } from './i18n';
import {
  clearSavedApiKey,
  getKeyStorageMode,
  loadSavedApiKey,
  saveApiKey,
} from './services/authStorage';
import {
  clearLocalCache,
  deleteAllConversationsStorage,
  exportConversationsJson,
  generateConversationTitle,
  loadCachedModels,
  loadConversations,
  loadPreferredModelId,
  loadSettings,
  saveCachedModels,
  saveConversations,
  savePreferredModelId,
  saveSettings,
} from './services/storageService';
import {
  fetchAvailableModels,
  generateImageWithGemini,
  streamChatResponse,
  uploadFileToGemini,
  validateApiKey,
} from './services/geminiService';
import {
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  speakText,
  stopSpeaking,
} from './services/voiceService';
import { classifyGeminiError } from './utils/errorHandler';
import { MAX_INLINE_BYTES, prepareAttachment } from './utils/files';
import { triggerHaptic } from './utils/haptics';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useThemeAndLocale } from './hooks/useTheme';

import { SplashScreen } from './components/SplashScreen';
import { LoginScreen } from './components/LoginScreen';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { EmptyState } from './components/EmptyState';
import { ChatMessageItem } from './components/ChatMessage';
import { Composer } from './components/Composer';
import { ModelSelectorSheet } from './components/ModelSelectorSheet';
import { ToolsSheet } from './components/ToolsSheet';
import { VoiceMode } from './components/VoiceMode';
import { SettingsModal } from './components/SettingsModal';
import { ConfirmDialog } from './components/ConfirmDialog';

type AppPhase = 'splash' | 'login' | 'chat';

export default function App() {
  const isOnline = useOnlineStatus();

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [phase, setPhase] = useState<AppPhase>('splash');
  const [splashStatus, setSplashStatus] = useState<string>('Restoring session...');

  const [apiKey, setApiKey] = useState<string>('');
  const [keyStorageMode, setKeyStorageMode] = useState<KeyStorageMode>(() => getKeyStorageMode());
  const [loginError, setLoginError] = useState<AppError | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);

  const [models, setModels] = useState<GeminiModelInfo[]>(() => loadCachedModels());
  const [selectedModelId, setSelectedModelId] = useState<string>(() => loadPreferredModelId());
  const [isRefreshingModels, setIsRefreshingModels] = useState(false);

  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations());
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  const [composerText, setComposerText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [tools, setTools] = useState<ToolOptions>(DEFAULT_TOOL_OPTIONS);

  const [isGenerating, setIsGenerating] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [isDictating, setIsDictating] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [modelSheetOpen, setModelSheetOpen] = useState(false);
  const [toolsSheetOpen, setToolsSheetOpen] = useState(false);
  const [voiceModeOpen, setVoiceModeOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const [showScrollDown, setShowScrollDown] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const userScrolledUpRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const pendingFilesMapRef = useRef<Map<string, File>>(new Map());
  const dictRecognizerRef = useRef<ReturnType<typeof createSpeechRecognizer>>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const edgeTouchStartX = useRef<number | null>(null);

  useThemeAndLocale(settings.theme, settings.language);
  const t = useMemo(() => getTranslations(settings.language), [settings.language]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2800);
  }, []);

  const updateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
    if (next.defaultModelId) {
      savePreferredModelId(next.defaultModelId);
    }
  }, []);

  const persistConversations = useCallback((next: Conversation[]) => {
    setConversations(next);
    saveConversations(next);
  }, []);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const selectedModel = useMemo(() => {
    if (!models.length) return null;
    return (
      models.find((m) => m.id === selectedModelId) ||
      models.find((m) => m.id === settings.defaultModelId) ||
      models.find((m) => m.isRecommended) ||
      models.find((m) => m.capabilities.chat && !m.capabilities.imageGeneration) ||
      models[0]
    );
  }, [models, selectedModelId, settings.defaultModelId]);

  const availableImageModels = useMemo(
    () => models.filter((m) => m.capabilities.imageGeneration),
    [models]
  );

  const liveModel = useMemo(
    () => models.find((m) => m.capabilities.liveAudio) ?? null,
    [models]
  );

  // Restore session on first boot
  useEffect(() => {
    let cancelled = false;
    const boot = async () => {
      const savedKey = loadSavedApiKey();
      const startTime = Date.now();

      if (!savedKey) {
        const wait = Math.max(0, 650 - (Date.now() - startTime));
        setTimeout(() => {
          if (!cancelled) setPhase('login');
        }, wait);
        return;
      }

      setApiKey(savedKey);
      setKeyStorageMode(getKeyStorageMode());

      try {
        if (navigator.onLine) {
          setSplashStatus('Connecting to Gemini API...');
          const discovered = await fetchAvailableModels(savedKey);
          if (cancelled) return;
          if (discovered.length > 0) {
            setModels(discovered);
            saveCachedModels(discovered);
            const pref = loadPreferredModelId();
            const chosen =
              discovered.find((m) => m.id === pref) ||
              discovered.find((m) => m.isRecommended) ||
              discovered[0];
            setSelectedModelId(chosen.id);
            savePreferredModelId(chosen.id);
            if (!settings.defaultModelId) {
              updateSettings({ ...settings, defaultModelId: chosen.id });
            }
          }
          setPhase('chat');
        } else {
          // Offline restore with cached models
          const cached = loadCachedModels();
          if (cached.length > 0) {
            setModels(cached);
          }
          setPhase('chat');
        }
      } catch (err) {
        if (cancelled) return;
        const appErr = classifyGeminiError(err, undefined, savedKey);
        if (appErr.code === 'INVALID_KEY' || appErr.code === 'PERMISSION_DENIED') {
          clearSavedApiKey();
          setApiKey('');
          setLoginError(appErr);
          setPhase('login');
        } else {
          // Keep user logged in if transient network error and cached models exist
          const cached = loadCachedModels();
          if (cached.length > 0) {
            setModels(cached);
            setPhase('chat');
          } else {
            setLoginError(appErr);
            setPhase('login');
          }
        }
      }
    };

    void boot();
    return () => {
      cancelled = true;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle smart auto-scroll during generation
  const scrollToBottom = useCallback((smooth = false) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto',
    });
    userScrolledUpRef.current = false;
    setShowScrollDown(false);
  }, []);

  const handleChatScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const scrolledUp = distanceFromBottom > 120;
    userScrolledUpRef.current = scrolledUp;
    setShowScrollDown(scrolledUp);
  };

  useEffect(() => {
    if (!userScrolledUpRef.current) {
      scrollToBottom(false);
    }
  }, [activeConversation?.messages.length, activeConversation?.messages[activeConversation.messages.length - 1]?.text, scrollToBottom]);

  // Connect / Login handler
  const handleConnect = async (key: string, mode: KeyStorageMode) => {
    setIsConnecting(true);
    setLoginError(null);
    try {
      const { models: discovered, recommendedModel } = await validateApiKey(key);
      saveApiKey(key, mode);
      setApiKey(key);
      setKeyStorageMode(mode);
      setModels(discovered);
      saveCachedModels(discovered);

      const chosenId =
        discovered.find((m) => m.id === selectedModelId)?.id || recommendedModel.id;
      setSelectedModelId(chosenId);
      savePreferredModelId(chosenId);
      updateSettings({ ...settings, defaultModelId: chosenId });
      triggerHaptic('medium');
      setPhase('chat');
    } catch (err) {
      const classified =
        err && typeof err === 'object' && 'code' in err && 'actionHint' in err
          ? (err as AppError)
          : classifyGeminiError(err, undefined, key);
      setLoginError(classified);
    } finally {
      setIsConnecting(false);
    }
  };

  // Refresh models dynamically
  const handleRefreshModels = async () => {
    if (!apiKey || isRefreshingModels) return;
    setIsRefreshingModels(true);
    try {
      const discovered = await fetchAvailableModels(apiKey);
      setModels(discovered);
      saveCachedModels(discovered);
      showToast(`Updated ${discovered.length} available models`);
    } catch (err) {
      const classified =
        err && typeof err === 'object' && 'code' in err
          ? (err as AppError)
          : classifyGeminiError(err, undefined, apiKey);
      showToast(classified.title);
    } finally {
      setIsRefreshingModels(false);
    }
  };

  // Select model
  const handleSelectModel = (model: GeminiModelInfo) => {
    setSelectedModelId(model.id);
    savePreferredModelId(model.id);
    // Reset incompatible tools automatically
    setTools((prev) => ({
      ...prev,
      imageGeneration: model.capabilities.imageGeneration ? prev.imageGeneration : false,
      searchGrounding: model.capabilities.searchGrounding ? prev.searchGrounding : false,
      structuredJson: model.capabilities.structuredJson ? prev.structuredJson : false,
      thinkingLevel: model.capabilities.thinking ? prev.thinkingLevel : 'default',
    }));
    triggerHaptic('selection');
    showToast(`Switched to ${model.displayName}`);
  };

  // Handle file attachments
  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);

    for (const file of files) {
      const prepared = await prepareAttachment(file, selectedModel);
      if (prepared.kind !== 'text' && file.size > MAX_INLINE_BYTES && prepared.uploadStatus === 'ready') {
        pendingFilesMapRef.current.set(prepared.id, file);
      }
      setAttachments((prev) => [...prev, prepared]);
    }
  };

  const handleRemoveAttachment = (id: string) => {
    pendingFilesMapRef.current.delete(id);
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  // Stop generation
  const handleStopGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
    setStreamingMsgId(null);
  };

  // Core send / stream lifecycle
  const runModelTurn = async (
    convId: string,
    historyMessages: ChatMessage[],
    modelToUse: GeminiModelInfo
  ) => {
    const modelMsgId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const placeholder: ChatMessage = {
      id: modelMsgId,
      role: 'model',
      text: '',
      modelId: modelToUse.id,
      createdAt: Date.now(),
    };

    const withPlaceholder = conversationsRefHelper(convId, [...historyMessages, placeholder]);
    persistConversations(withPlaceholder);

    setIsGenerating(true);
    setStreamingMsgId(modelMsgId);
    userScrolledUpRef.current = false;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const patchModelMsg = (updater: (m: ChatMessage) => ChatMessage) => {
      setConversations((prev) => {
        const next = prev.map((c) => {
          if (c.id !== convId) return c;
          return {
            ...c,
            updatedAt: Date.now(),
            messages: c.messages.map((m) => (m.id === modelMsgId ? updater(m) : m)),
          };
        });
        saveConversations(next);
        return next;
      });
    };

    try {
      // Dedicated image generation flow if selected
      if (tools.imageGeneration && modelToUse.capabilities.imageGeneration) {
        const lastUser = historyMessages[historyMessages.length - 1];
        const result = await generateImageWithGemini(
          apiKey,
          modelToUse.id,
          lastUser.text,
          lastUser.attachments ?? [],
          controller.signal
        );
        patchModelMsg((m) => ({
          ...m,
          text: result.text || 'Here is your generated image:',
          generatedMedia: result.media,
        }));
      } else {
        const result = await streamChatResponse({
          apiKey,
          model: modelToUse,
          messages: historyMessages,
          settings,
          tools,
          signal: controller.signal,
          callbacks: {
            onChunk: (_delta, accumulated) => {
              patchModelMsg((m) => ({ ...m, text: accumulated }));
            },
            onThoughtChunk: (thought) => {
              patchModelMsg((m) => ({ ...m, thoughtText: thought }));
            },
            onSources: (sources) => {
              patchModelMsg((m) => ({ ...m, sources }));
            },
            onMedia: (mediaItem) => {
              patchModelMsg((m) => ({
                ...m,
                generatedMedia: [...(m.generatedMedia ?? []), mediaItem],
              }));
            },
          },
        });

        if (settings.autoSpeakResponses && result.text.trim()) {
          const langCode =
            settings.language === 'fa' ? 'fa-IR' : settings.language === 'ar' ? 'ar-SA' : 'en-US';
          setSpeakingMsgId(modelMsgId);
          speakText(result.text, {
            voiceName: settings.voiceName,
            rate: settings.speechRate,
            lang: langCode,
            onEnd: () => setSpeakingMsgId(null),
          });
        }
      }
    } catch (err) {
      const appErr =
        err && typeof err === 'object' && 'code' in err && 'actionHint' in err
          ? (err as AppError)
          : classifyGeminiError(err, undefined, apiKey);

      if (appErr.code === 'CANCELLED') {
        // Keep whatever partial text was streamed
        patchModelMsg((m) => m);
      } else {
        patchModelMsg((m) => ({
          ...m,
          isError: true,
          errorDetails: appErr,
        }));
      }
    } finally {
      setIsGenerating(false);
      setStreamingMsgId(null);
      abortRef.current = null;
    }
  };

  // Helper to update conversations state safely with latest array reference
  const conversationsLatestRef = useRef(conversations);
  useEffect(() => {
    conversationsLatestRef.current = conversations;
  }, [conversations]);

  const conversationsRefHelper = (convId: string, messages: ChatMessage[]): Conversation[] => {
    const exists = conversationsLatestRef.current.some((c) => c.id === convId);
    if (exists) {
      return conversationsLatestRef.current.map((c) =>
        c.id === convId ? { ...c, messages, updatedAt: Date.now() } : c
      );
    }
    const firstUserText = messages.find((m) => m.role === 'user')?.text || 'New chat';
    const created: Conversation = {
      id: convId,
      title: generateConversationTitle(firstUserText),
      messages,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      modelId: selectedModel?.id || '',
    };
    return [created, ...conversationsLatestRef.current];
  };

  // Send message from composer
  const handleSend = async () => {
    if (isGenerating) return;
    if (!selectedModel) {
      setModelSheetOpen(true);
      showToast('Select a Gemini model first');
      return;
    }

    const validAtts = attachments.filter((a) => a.uploadStatus !== 'error');
    const trimmed = composerText.trim();
    if (!trimmed && validAtts.length === 0) return;

    // Upload any large (> 10MB) files via Gemini Files API before sending
    const readyAtts: Attachment[] = [];
    for (const att of validAtts) {
      const pendingFile = pendingFilesMapRef.current.get(att.id);
      if (pendingFile && !att.fileUri) {
        setAttachments((prev) =>
          prev.map((x) => (x.id === att.id ? { ...x, uploadStatus: 'uploading', uploadProgress: 5 } : x))
        );
        try {
          const uploaded = await uploadFileToGemini(apiKey, pendingFile, att.mimeType, (pct) => {
            setAttachments((prev) =>
              prev.map((x) => (x.id === att.id ? { ...x, uploadProgress: pct } : x))
            );
          });
          pendingFilesMapRef.current.delete(att.id);
          readyAtts.push({
            ...att,
            fileUri: uploaded.fileUri,
            mimeType: uploaded.mimeType,
            uploadStatus: 'ready',
          });
        } catch (err) {
          const appErr =
            err && typeof err === 'object' && 'message' in err
              ? (err as AppError)
              : classifyGeminiError(err, undefined, apiKey);
          setAttachments((prev) =>
            prev.map((x) =>
              x.id === att.id
                ? { ...x, uploadStatus: 'error', errorMessage: appErr.message }
                : x
            )
          );
          showToast(appErr.title);
          return;
        }
      } else {
        readyAtts.push(att);
      }
    }

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: trimmed,
      attachments: readyAtts.length > 0 ? readyAtts : undefined,
      createdAt: Date.now(),
    };

    const convId = activeConversationId ?? `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const existingMessages = activeConversation?.messages ?? [];
    const nextHistory = [...existingMessages, userMsg];

    if (!activeConversationId) {
      setActiveConversationId(convId);
    }

    setComposerText('');
    setAttachments([]);
    triggerHaptic('light');

    const updatedConvs = conversationsRefHelper(convId, nextHistory);
    conversationsLatestRef.current = updatedConvs;
    persistConversations(updatedConvs);

    await runModelTurn(convId, nextHistory, selectedModel);
  };

  // Edit user message and fork cleanly from that point
  const handleEditUserMessage = async (messageId: string, newText: string) => {
    if (!activeConversation || !selectedModel) return;
    handleStopGeneration();
    const idx = activeConversation.messages.findIndex((m) => m.id === messageId);
    if (idx < 0) return;

    const prior = activeConversation.messages.slice(0, idx);
    const editedMsg: ChatMessage = {
      ...activeConversation.messages[idx],
      text: newText,
      createdAt: Date.now(),
    };
    const nextHistory = [...prior, editedMsg];
    const updatedConvs = conversationsRefHelper(activeConversation.id, nextHistory);
    conversationsLatestRef.current = updatedConvs;
    persistConversations(updatedConvs);

    await runModelTurn(activeConversation.id, nextHistory, selectedModel);
  };

  // Regenerate or retry from last user turn
  const handleRegenerate = async () => {
    if (!activeConversation || !selectedModel || isGenerating) return;
    const msgs = activeConversation.messages;
    let lastUserIdx = -1;
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'user') {
        lastUserIdx = i;
        break;
      }
    }
    if (lastUserIdx < 0) return;
    const nextHistory = msgs.slice(0, lastUserIdx + 1);
    const updatedConvs = conversationsRefHelper(activeConversation.id, nextHistory);
    conversationsLatestRef.current = updatedConvs;
    persistConversations(updatedConvs);
    await runModelTurn(activeConversation.id, nextHistory, selectedModel);
  };

  // Dictation in composer
  const handleToggleDictate = () => {
    if (isDictating) {
      try {
        dictRecognizerRef.current?.stop();
      } catch {
        // Ignore
      }
      setIsDictating(false);
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      showToast('Voice dictation is not supported in this browser.');
      return;
    }

    const langCode =
      settings.language === 'fa' ? 'fa-IR' : settings.language === 'ar' ? 'ar-SA' : 'en-US';
    const baseText = composerText ? `${composerText.trim()} ` : '';

    const rec = createSpeechRecognizer(langCode, {
      onInterim: (text) => setComposerText(baseText + text),
      onFinal: (finalText) => {
        setComposerText(baseText + finalText);
        setIsDictating(false);
      },
      onError: () => {
        setIsDictating(false);
        showToast('Could not capture speech. Check microphone permission.');
      },
      onEnd: () => setIsDictating(false),
    });
    dictRecognizerRef.current = rec;
    setIsDictating(true);
    try {
      rec?.start();
    } catch {
      setIsDictating(false);
    }
  };

  // Save a voice mode turn into active conversation
  const handleSaveVoiceTurn = (userText: string, modelText: string) => {
    const convId = activeConversationId ?? `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const existing =
      conversationsLatestRef.current.find((c) => c.id === convId)?.messages ?? [];
    const nextMsgs: ChatMessage[] = [
      ...existing,
      { id: `vu_${Date.now()}`, role: 'user', text: userText, createdAt: Date.now() },
      {
        id: `vm_${Date.now() + 1}`,
        role: 'model',
        text: modelText,
        modelId: selectedModel?.id,
        createdAt: Date.now() + 1,
      },
    ];
    if (!activeConversationId) setActiveConversationId(convId);
    const updated = conversationsRefHelper(convId, nextMsgs);
    conversationsLatestRef.current = updated;
    persistConversations(updated);
  };

  // Conversation actions
  const handleNewChat = () => {
    handleStopGeneration();
    stopSpeaking();
    setSpeakingMsgId(null);
    setActiveConversationId(null);
    setComposerText('');
    setAttachments([]);
    triggerHaptic('selection');
  };

  const handleRenameConversation = (id: string, title: string) => {
    persistConversations(
      conversations.map((c) => (c.id === id ? { ...c, title } : c))
    );
  };

  const handleTogglePinConversation = (id: string) => {
    persistConversations(
      conversations.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c))
    );
  };

  const handleConfirmDeleteSingle = () => {
    if (!deleteTargetId) return;
    const next = conversations.filter((c) => c.id !== deleteTargetId);
    persistConversations(next);
    if (activeConversationId === deleteTargetId) {
      setActiveConversationId(null);
    }
    setDeleteTargetId(null);
    showToast('Conversation deleted');
  };

  const handleDisconnect = (deleteChats: boolean) => {
    handleStopGeneration();
    stopSpeaking();
    setVoiceModeOpen(false);
    setSettingsOpen(false);
    setConfirmDisconnect(false);
    clearSavedApiKey();
    setApiKey('');
    setModels([]);
    setLoginError(null);
    if (deleteChats) {
      deleteAllConversationsStorage();
      setConversations([]);
      setActiveConversationId(null);
    }
    setPhase('login');
  };

  // Edge swipe to open mobile sidebar
  const handleEdgeTouchStart = (e: React.TouchEvent) => {
    const x = e.touches[0].clientX;
    const isRtl = document.documentElement.dir === 'rtl';
    if ((!isRtl && x < 24) || (isRtl && x > window.innerWidth - 24)) {
      edgeTouchStartX.current = x;
    } else {
      edgeTouchStartX.current = null;
    }
  };

  const handleEdgeTouchEnd = (e: React.TouchEvent) => {
    if (edgeTouchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - edgeTouchStartX.current;
    const isRtl = document.documentElement.dir === 'rtl';
    if ((!isRtl && dx > 56) || (isRtl && dx < -56)) {
      setSidebarOpen(true);
    }
    edgeTouchStartX.current = null;
  };

  if (phase === 'splash') {
    return <SplashScreen tagline={t.tagline} statusText={splashStatus} />;
  }

  if (phase === 'login') {
    return (
      <LoginScreen
        t={t}
        initialStorageMode={keyStorageMode}
        onConnect={handleConnect}
        isConnecting={isConnecting}
        error={loginError}
        onClearError={() => setLoginError(null)}
      />
    );
  }

  const messages = activeConversation?.messages ?? [];

  return (
    <div
      onTouchStart={handleEdgeTouchStart}
      onTouchEnd={handleEdgeTouchEnd}
      className="h-[100dvh] w-full flex overflow-hidden bg-white dark:bg-[#0E1016] text-slate-900 dark:text-slate-100"
    >
      {/* Navigation Drawer / Desktop Sidebar */}
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        t={t}
        conversations={conversations}
        activeConversationId={activeConversationId}
        isOnline={isOnline}
        isConnected={Boolean(apiKey)}
        onNewChat={handleNewChat}
        onSelectConversation={(id) => {
          handleStopGeneration();
          setActiveConversationId(id);
          userScrolledUpRef.current = false;
        }}
        onRenameConversation={handleRenameConversation}
        onTogglePinConversation={handleTogglePinConversation}
        onRequestDeleteConversation={(id) => setDeleteTargetId(id)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Main Chat Area */}
      <main className="flex-1 min-w-0 h-full flex flex-col relative">
        <TopBar
          t={t}
          selectedModel={selectedModel}
          hasActiveConversation={Boolean(activeConversation)}
          onOpenSidebar={() => setSidebarOpen(true)}
          onOpenModelSelector={() => setModelSheetOpen(true)}
          onNewChat={handleNewChat}
          onOpenVoiceMode={() => setVoiceModeOpen(true)}
          onOpenTools={() => setToolsSheetOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onExportChat={() => {
            if (activeConversation) {
              exportConversationsJson([activeConversation]);
              showToast('Conversation exported');
            }
          }}
          onDeleteConversation={() => {
            if (activeConversation) setDeleteTargetId(activeConversation.id);
          }}
        />

        {/* Offline notice */}
        {!isOnline && (
          <div className="px-4 py-2 bg-amber-500/15 border-b border-amber-500/25 flex items-center justify-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-200">
            <WifiOff className="w-3.5 h-3.5" />
            <span>Offline — Showing locally saved conversations.</span>
          </div>
        )}

        {/* Scrollable chat feed or empty state */}
        <div
          ref={scrollContainerRef}
          onScroll={handleChatScroll}
          className="flex-1 overflow-y-auto custom-scrollbar flex flex-col"
        >
          {messages.length === 0 ? (
            <EmptyState
              t={t}
              language={settings.language}
              onSelectPrompt={(prompt) => {
                setComposerText(prompt);
              }}
              onTriggerAttachment={() => fileInputRef.current?.click()}
            />
          ) : (
            <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-6 space-y-6">
              {messages.map((msg, idx) => (
                <ChatMessageItem
                  key={msg.id}
                  message={msg}
                  t={t}
                  textSize={settings.textSize}
                  isStreaming={msg.id === streamingMsgId}
                  isSpeaking={msg.id === speakingMsgId}
                  onEditUserMessage={handleEditUserMessage}
                  onRegenerate={idx === messages.length - 1 ? handleRegenerate : undefined}
                  onRetry={handleRegenerate}
                  onSpeak={(text, id) => {
                    const langCode =
                      settings.language === 'fa'
                        ? 'fa-IR'
                        : settings.language === 'ar'
                          ? 'ar-SA'
                          : 'en-US';
                    setSpeakingMsgId(id);
                    speakText(text, {
                      voiceName: settings.voiceName,
                      rate: settings.speechRate,
                      lang: langCode,
                      onEnd: () => setSpeakingMsgId(null),
                    });
                  }}
                  onStopSpeaking={() => {
                    stopSpeaking();
                    setSpeakingMsgId(null);
                  }}
                  onErrorAction={(action) => {
                    if (action === 'select_model') setModelSheetOpen(true);
                    else if (action === 'change_key') setConfirmDisconnect(true);
                    else if (action === 'retry') void handleRegenerate();
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Scroll to bottom floating button */}
        {showScrollDown && messages.length > 0 && (
          <button
            type="button"
            onClick={() => scrollToBottom(true)}
            aria-label="Scroll to latest message"
            className="absolute bottom-[112px] left-1/2 -translate-x-1/2 z-20 w-10 h-10 rounded-full bg-white dark:bg-[#1E2333] border border-slate-200 dark:border-white/15 shadow-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:scale-105 transition cursor-pointer"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
        )}

        {/* Bottom floating composer */}
        <Composer
          t={t}
          value={composerText}
          onChange={setComposerText}
          attachments={attachments}
          onFilesSelected={handleFilesSelected}
          onRemoveAttachment={handleRemoveAttachment}
          tools={tools}
          onOpenTools={() => setToolsSheetOpen(true)}
          onSend={() => void handleSend()}
          onStop={handleStopGeneration}
          isGenerating={isGenerating}
          isDictating={isDictating}
          onToggleDictate={handleToggleDictate}
          onOpenVoiceMode={() => setVoiceModeOpen(true)}
          fileInputRef={fileInputRef}
          cameraInputRef={cameraInputRef}
        />
      </main>

      {/* Modals & Bottom Sheets */}
      <ModelSelectorSheet
        open={modelSheetOpen}
        t={t}
        models={models}
        selectedModelId={selectedModel?.id || ''}
        isRefreshing={isRefreshingModels}
        onSelect={handleSelectModel}
        onRefresh={() => void handleRefreshModels()}
        onClose={() => setModelSheetOpen(false)}
      />

      <ToolsSheet
        open={toolsSheetOpen}
        t={t}
        selectedModel={selectedModel}
        availableImageModels={availableImageModels}
        tools={tools}
        onChange={setTools}
        onSwitchToImageModel={handleSelectModel}
        onClose={() => setToolsSheetOpen(false)}
      />

      <VoiceMode
        open={voiceModeOpen}
        apiKey={apiKey}
        selectedModel={selectedModel}
        liveModel={liveModel}
        settings={settings}
        onClose={() => setVoiceModeOpen(false)}
        onSaveTurn={handleSaveVoiceTurn}
      />

      <SettingsModal
        open={settingsOpen}
        t={t}
        apiKey={apiKey}
        keyStorageMode={keyStorageMode}
        settings={settings}
        models={models}
        conversationCount={conversations.length}
        onUpdateSettings={updateSettings}
        onTestConnection={async () => {
          try {
            const { models: found } = await validateApiKey(apiKey);
            setModels(found);
            saveCachedModels(found);
            return {
              ok: true,
              message: `Connected successfully (${found.length} models available).`,
            };
          } catch (err) {
            const appErr =
              err && typeof err === 'object' && 'message' in err
                ? (err as AppError)
                : classifyGeminiError(err, undefined, apiKey);
            return { ok: false, message: appErr.message };
          }
        }}
        onReplaceKey={() => {
          setSettingsOpen(false);
          setConfirmDisconnect(true);
        }}
        onDisconnect={() => {
          setSettingsOpen(false);
          setConfirmDisconnect(true);
        }}
        onExportConversations={() => {
          exportConversationsJson(conversations);
          showToast('All conversations exported');
        }}
        onDeleteAllConversations={() => {
          setSettingsOpen(false);
          setConfirmDeleteAll(true);
        }}
        onClearCache={() => {
          clearLocalCache();
          showToast('Local model cache cleared');
        }}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Confirmation dialogs */}
      <ConfirmDialog
        open={deleteTargetId !== null}
        title="Delete conversation?"
        description="This conversation will be permanently removed from this device."
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        destructive
        onConfirm={handleConfirmDeleteSingle}
        onCancel={() => setDeleteTargetId(null)}
      />

      <ConfirmDialog
        open={confirmDeleteAll}
        title="Delete all conversations?"
        description="All locally saved chats will be permanently erased. Consider exporting them first."
        confirmLabel="Delete all"
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => {
          deleteAllConversationsStorage();
          setConversations([]);
          setActiveConversationId(null);
          setConfirmDeleteAll(false);
          showToast('All conversations deleted');
        }}
        onCancel={() => setConfirmDeleteAll(false)}
      />

      <ConfirmDialog
        open={confirmDisconnect}
        title="Disconnect API key?"
        description="Your saved API key will be removed and active sessions will stop. Do you want to keep your local conversation history?"
        confirmLabel="Disconnect & delete chats"
        secondaryAction={{
          label: 'Disconnect & keep chats',
          onClick: () => handleDisconnect(false),
        }}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => handleDisconnect(true)}
        onCancel={() => setConfirmDisconnect(false)}
      />

      {/* Lightweight toast notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-slate-900/92 dark:bg-white/95 text-white dark:text-slate-900 text-xs font-medium shadow-lg pointer-events-none animate-fade-in-up whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
