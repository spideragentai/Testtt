import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type Conversation,
  type GeminiModelInfo,
} from '../types';

const CONVERSATIONS_KEY = 'gemini_api_conversations_v1';
const SETTINGS_KEY = 'gemini_api_settings_v1';
const MODELS_CACHE_KEY = 'gemini_api_models_cache_v1';
const PREFERRED_MODEL_KEY = 'gemini_api_preferred_model_v1';

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): boolean {
  try {
    // Strip ephemeral inline base64 previews from oversized attachments only if storage overflows
    localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations));
    return true;
  } catch {
    try {
      const compact = conversations.map((c) => ({
        ...c,
        messages: c.messages.map((m) => ({
          ...m,
          attachments: m.attachments?.map((att) =>
            att.inlineBase64 && att.inlineBase64.length > 250_000
              ? { ...att, inlineBase64: undefined, dataUrl: undefined }
              : att
          ),
          generatedMedia: m.generatedMedia?.slice(0, 2),
        })),
      }));
      localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(compact));
      return true;
    } catch {
      return false;
    }
  }
}

export function deleteAllConversationsStorage(): void {
  try {
    localStorage.removeItem(CONVERSATIONS_KEY);
  } catch {
    // Ignore
  }
}

export function clearLocalCache(): void {
  try {
    localStorage.removeItem(MODELS_CACHE_KEY);
  } catch {
    // Ignore
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function loadCachedModels(): GeminiModelInfo[] {
  try {
    const raw = localStorage.getItem(MODELS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCachedModels(models: GeminiModelInfo[]): void {
  try {
    localStorage.setItem(MODELS_CACHE_KEY, JSON.stringify(models));
  } catch {
    // Ignore
  }
}

export function loadPreferredModelId(): string {
  try {
    return localStorage.getItem(PREFERRED_MODEL_KEY) || '';
  } catch {
    return '';
  }
}

export function savePreferredModelId(modelId: string): void {
  try {
    localStorage.setItem(PREFERRED_MODEL_KEY, modelId);
  } catch {
    // Ignore
  }
}

export function generateConversationTitle(firstPrompt: string): string {
  const clean = firstPrompt.replace(/\s+/g, ' ').trim();
  if (!clean) return 'New chat';
  if (clean.length <= 44) return clean;
  return `${clean.slice(0, 42).trim()}…`;
}

/**
 * Exports all conversations as JSON without any API keys or secrets.
 */
export function exportConversationsJson(conversations: Conversation[]): void {
  const safePayload = {
    exportedAt: new Date().toISOString(),
    app: 'Gemini API',
    conversationCount: conversations.length,
    conversations: conversations.map((c) => ({
      id: c.id,
      title: c.title,
      modelId: c.modelId,
      pinned: !!c.pinned,
      createdAt: new Date(c.createdAt).toISOString(),
      updatedAt: new Date(c.updatedAt).toISOString(),
      messages: c.messages.map((m) => ({
        role: m.role,
        text: m.text,
        createdAt: new Date(m.createdAt).toISOString(),
        attachments: m.attachments?.map((a) => ({
          name: a.name,
          mimeType: a.mimeType,
          size: a.size,
          kind: a.kind,
        })),
        sources: m.sources,
      })),
    })),
  };

  const blob = new Blob([JSON.stringify(safePayload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `gemini-api-chats-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export type ConversationGroupKey =
  | 'pinned'
  | 'today'
  | 'yesterday'
  | 'prev7Days'
  | 'prev30Days'
  | 'older';

export function groupConversations(
  conversations: Conversation[]
): Array<{ key: ConversationGroupKey; items: Conversation[] }> {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86_400_000;
  const startOf7Days = startOfToday - 7 * 86_400_000;
  const startOf30Days = startOfToday - 30 * 86_400_000;

  const buckets: Record<ConversationGroupKey, Conversation[]> = {
    pinned: [],
    today: [],
    yesterday: [],
    prev7Days: [],
    prev30Days: [],
    older: [],
  };

  const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);

  for (const conv of sorted) {
    if (conv.pinned) {
      buckets.pinned.push(conv);
    } else if (conv.updatedAt >= startOfToday) {
      buckets.today.push(conv);
    } else if (conv.updatedAt >= startOfYesterday) {
      buckets.yesterday.push(conv);
    } else if (conv.updatedAt >= startOf7Days) {
      buckets.prev7Days.push(conv);
    } else if (conv.updatedAt >= startOf30Days) {
      buckets.prev30Days.push(conv);
    } else {
      buckets.older.push(conv);
    }
  }

  const order: ConversationGroupKey[] = [
    'pinned',
    'today',
    'yesterday',
    'prev7Days',
    'prev30Days',
    'older',
  ];
  return order
    .filter((key) => buckets[key].length > 0)
    .map((key) => ({ key, items: buckets[key] }));
}
