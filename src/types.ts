export type ThemeMode = 'system' | 'dark' | 'light';
export type TextSize = 'sm' | 'md' | 'lg';
export type AppLanguage = 'en' | 'fa' | 'ar';
export type KeyStorageMode = 'local' | 'session';
export type ThinkingLevel = 'default' | 'low' | 'medium' | 'high';

export type AttachmentKind = 'image' | 'pdf' | 'text' | 'audio' | 'video';

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: AttachmentKind;
  /** Preview data URL (for images/audio/video) or small inline base64 data (without data: prefix) */
  dataUrl?: string;
  inlineBase64?: string;
  textContent?: string;
  /** Gemini Files API URI for large uploaded files */
  fileUri?: string;
  uploadProgress?: number;
  uploadStatus: 'ready' | 'uploading' | 'error';
  errorMessage?: string;
}

export interface GroundingSource {
  title: string;
  url: string;
}

export interface GeneratedMedia {
  mimeType: string;
  dataUrl: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  thoughtText?: string;
  attachments?: Attachment[];
  generatedMedia?: GeneratedMedia[];
  sources?: GroundingSource[];
  modelId?: string;
  createdAt: number;
  isError?: boolean;
  errorDetails?: AppError;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  modelId: string;
  pinned?: boolean;
}

export interface ModelCapabilities {
  chat: boolean;
  vision: boolean;
  audioInput: boolean;
  videoInput: boolean;
  pdf: boolean;
  imageGeneration: boolean;
  searchGrounding: boolean;
  thinking: boolean;
  liveAudio: boolean;
  tts: boolean;
  structuredJson: boolean;
}

export interface GeminiModelInfo {
  id: string; // e.g., "gemini-2.5-flash"
  name: string; // e.g., "models/gemini-2.5-flash"
  displayName: string;
  description: string;
  inputTokenLimit: number;
  outputTokenLimit: number;
  supportedGenerationMethods: string[];
  capabilities: ModelCapabilities;
  isRecommended?: boolean;
}

export interface ToolOptions {
  searchGrounding: boolean;
  imageGeneration: boolean;
  structuredJson: boolean;
  jsonSchemaText: string;
  thinkingLevel: ThinkingLevel;
}

export interface AppSettings {
  theme: ThemeMode;
  textSize: TextSize;
  language: AppLanguage;
  defaultModelId: string;
  systemInstruction: string;
  responseLanguage: string;
  temperature: number | null;
  maxOutputTokens: number | null;
  voiceName: string;
  speechRate: number;
  autoSpeakResponses: boolean;
  preferLiveApi: boolean;
}

export type AppErrorCode =
  | 'INVALID_KEY'
  | 'PERMISSION_DENIED'
  | 'NETWORK'
  | 'RATE_LIMIT'
  | 'QUOTA_EXHAUSTED'
  | 'MODEL_UNAVAILABLE'
  | 'UNSUPPORTED_ATTACHMENT'
  | 'FILE_TOO_LARGE'
  | 'TIMEOUT'
  | 'SAFETY_BLOCKED'
  | 'CANCELLED'
  | 'SERVER_ERROR'
  | 'UNKNOWN';

export interface AppError {
  code: AppErrorCode;
  title: string;
  message: string;
  actionHint: 'retry' | 'change_key' | 'select_model' | 'check_connection' | 'none';
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  textSize: 'md',
  language: 'en',
  defaultModelId: '',
  systemInstruction: '',
  responseLanguage: 'auto',
  temperature: null,
  maxOutputTokens: null,
  voiceName: '',
  speechRate: 1.0,
  autoSpeakResponses: false,
  preferLiveApi: true,
};

export const DEFAULT_TOOL_OPTIONS: ToolOptions = {
  searchGrounding: false,
  imageGeneration: false,
  structuredJson: false,
  jsonSchemaText: '',
  thinkingLevel: 'default',
};
