import type {
  AppSettings,
  Attachment,
  ChatMessage,
  GeminiModelInfo,
  GeneratedMedia,
  GroundingSource,
  ModelCapabilities,
  ToolOptions,
} from '../types';
import { classifyGeminiError } from '../utils/errorHandler';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const GEMINI_UPLOAD_BASE = 'https://generativelanguage.googleapis.com/upload/v1beta';

interface RawModel {
  name?: string;
  baseModelId?: string;
  displayName?: string;
  description?: string;
  inputTokenLimit?: number;
  outputTokenLimit?: number;
  supportedGenerationMethods?: string[];
  thinking?: boolean;
}

function inferCapabilities(m: RawModel): ModelCapabilities {
  const id = (m.name || '').replace(/^models\//, '').toLowerCase();
  const methods = m.supportedGenerationMethods || [];
  const canGenerate = methods.includes('generateContent');
  const isImageGen =
    id.includes('image') ||
    id.includes('imagen') ||
    id.includes('nano-banana');
  const isLive =
    id.includes('live') ||
    methods.includes('bidiGenerateContent');
  const isTts = id.includes('tts');
  const isEmbedding = id.includes('embedding') || id.includes('aqa');

  const isGeminiText =
    canGenerate && !isEmbedding && !isTts && (id.includes('gemini') || id.includes('gemma') || id.includes('learnlm'));

  const isMultimodal = isGeminiText && !id.includes('gemma');
  const supportsThinking =
    Boolean(m.thinking) ||
    id.includes('2.5') ||
    id.includes('gemini-3') ||
    id.includes('gemini-4') ||
    id.includes('helium') ||
    id.includes('hydrogen') ||
    id.includes('neon') ||
    id.includes('carbon') ||
    id.includes('argon') ||
    id.includes('thinking');

  return {
    chat: canGenerate && !isEmbedding && !isTts,
    vision: isMultimodal,
    audioInput: isMultimodal,
    videoInput: isMultimodal,
    pdf: isMultimodal,
    imageGeneration: isImageGen,
    searchGrounding: isGeminiText && !id.includes('gemma') && !isImageGen,
    thinking: supportsThinking,
    liveAudio: isLive,
    tts: isTts,
    structuredJson: isGeminiText && !isImageGen,
  };
}

function modelPriorityScore(model: GeminiModelInfo): number {
  const id = model.id.toLowerCase();
  let score = 0;
  if (id.includes('gemini-4-neon') || id.includes('gemini-4-carbon')) score += 95;
  else if (id.includes('gemini-helium') || id.includes('gemini-4-hydrogen')) score += 92;
  else if (id.includes('gemini-3')) score += 88;
  else if (id.includes('gemini-2.5-flash') && !id.includes('lite') && !id.includes('image')) score += 84;
  else if (id.includes('gemini-2.5-pro')) score += 82;
  else if (id.includes('gemini-2.5-flash-lite')) score += 74;
  else if (id.includes('flash')) score += 60;
  else if (id.includes('pro')) score += 55;
  if (id.includes('preview') || id.includes('exp')) score -= 6;
  if (id.includes('image') || id.includes('tts') || id.includes('live')) score -= 20;
  if (id.includes('gemma')) score -= 40;
  return score;
}

/**
 * Fetches all available models for the supplied API key directly from Google Gemini API.
 */
export async function fetchAvailableModels(
  apiKey: string,
  signal?: AbortSignal
): Promise<GeminiModelInfo[]> {
  const res = await fetch(`${GEMINI_BASE}/models?pageSize=100`, {
    method: 'GET',
    headers: {
      'x-goog-api-key': apiKey.trim(),
    },
    signal,
  });

  if (!res.ok) {
    let errText = '';
    try {
      const json = await res.json();
      errText = json?.error?.message || '';
    } catch {
      errText = res.statusText;
    }
    throw classifyGeminiError(new Error(errText), res.status, apiKey);
  }

  const data = await res.json();
  const rawModels: RawModel[] = Array.isArray(data?.models) ? data.models : [];

  const parsed: GeminiModelInfo[] = [];
  for (const m of rawModels) {
    if (!m.name) continue;
    const id = m.name.replace(/^models\//, '');
    const lower = id.toLowerCase();
    // Skip embeddings, legacy deprecated models, or non-interactive utilities
    if (
      lower.includes('embedding') ||
      lower.includes('aqa') ||
      lower.includes('gemini-1.0') ||
      lower.includes('gemini-1.5') ||
      lower.includes('gemini-2.0-flash-thinking') ||
      lower === 'gemini-pro' ||
      lower === 'gemini-pro-vision'
    ) {
      continue;
    }

    const capabilities = inferCapabilities(m);
    if (!capabilities.chat && !capabilities.liveAudio && !capabilities.imageGeneration) {
      continue;
    }

    parsed.push({
      id,
      name: m.name,
      displayName: m.displayName || id,
      description: m.description || '',
      inputTokenLimit: m.inputTokenLimit || 0,
      outputTokenLimit: m.outputTokenLimit || 0,
      supportedGenerationMethods: m.supportedGenerationMethods || [],
      capabilities,
    });
  }

  parsed.sort((a, b) => modelPriorityScore(b) - modelPriorityScore(a));
  const firstChat = parsed.find((m) => m.capabilities.chat && !m.capabilities.imageGeneration);
  if (firstChat) {
    firstChat.isRecommended = true;
  }

  return parsed;
}

/**
 * Validates the user's API key against the official Gemini API:
 * 1. Fetches available models via GET /v1beta/models
 * 2. Confirms at least one compatible generative model is available
 * 3. Runs a zero-output-token countTokens probe on the chosen model
 */
export async function validateApiKey(
  apiKey: string,
  signal?: AbortSignal
): Promise<{ models: GeminiModelInfo[]; recommendedModel: GeminiModelInfo }> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw classifyGeminiError(new Error('API key cannot be empty.'));
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18_000);
  const combinedSignal = signal ?? controller.signal;

  try {
    const models = await fetchAvailableModels(cleanKey, combinedSignal);
    const chatModels = models.filter((m) => m.capabilities.chat && !m.capabilities.imageGeneration);
    if (chatModels.length === 0) {
      throw classifyGeminiError(
        new Error('No compatible Gemini chat models are available for this API key.'),
        404,
        cleanKey
      );
    }

    const recommendedModel = chatModels[0];

    // Confirm real access using lightweight countTokens probe
    const probeRes = await fetch(
      `${GEMINI_BASE}/models/${encodeURIComponent(recommendedModel.id)}:countTokens`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': cleanKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'hi' }] }],
        }),
        signal: combinedSignal,
      }
    );

    if (!probeRes.ok && (probeRes.status === 400 || probeRes.status === 401 || probeRes.status === 403 || probeRes.status === 429)) {
      let errMsg = '';
      try {
        const errJson = await probeRes.json();
        errMsg = errJson?.error?.message || '';
      } catch {
        errMsg = probeRes.statusText;
      }
      throw classifyGeminiError(new Error(errMsg), probeRes.status, cleanKey);
    }

    return { models, recommendedModel };
  } catch (err) {
    if (controller.signal.aborted && !signal?.aborted) {
      throw classifyGeminiError(new Error('Request timed out while validating your API key.'), undefined, cleanKey);
    }
    if (err && typeof err === 'object' && 'code' in err && 'actionHint' in err) {
      throw err;
    }
    throw classifyGeminiError(err, undefined, cleanKey);
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Uploads large media files (> 10 MB) to the official Gemini Files API with progress callback.
 */
export function uploadFileToGemini(
  apiKey: string,
  file: File,
  mimeType: string,
  onProgress?: (percent: number) => void
): Promise<{ fileUri: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${GEMINI_UPLOAD_BASE}/files?uploadType=media`);
    xhr.setRequestHeader('x-goog-api-key', apiKey.trim());
    xhr.setRequestHeader('X-Goog-Upload-Command', 'start, upload, finalize');
    xhr.setRequestHeader('X-Goog-Upload-Header-Content-Length', String(file.size));
    xhr.setRequestHeader('X-Goog-Upload-Header-Content-Type', mimeType);
    xhr.setRequestHeader('Content-Type', mimeType);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && json?.file?.uri) {
          resolve({ fileUri: json.file.uri, mimeType: json.file.mimeType || mimeType });
        } else {
          reject(
            classifyGeminiError(
              new Error(json?.error?.message || 'File upload failed.'),
              xhr.status,
              apiKey
            )
          );
        }
      } catch {
        reject(classifyGeminiError(new Error('Invalid upload response.'), xhr.status, apiKey));
      }
    };

    xhr.onerror = () => {
      reject(classifyGeminiError(new Error('Failed to fetch during upload.'), undefined, apiKey));
    };

    xhr.send(file);
  });
}

function buildContentParts(msg: ChatMessage): Array<Record<string, unknown>> {
  const parts: Array<Record<string, unknown>> = [];

  if (msg.attachments && msg.attachments.length > 0) {
    for (const att of msg.attachments) {
      if (att.uploadStatus === 'error') continue;
      if (att.kind === 'text' && att.textContent) {
        parts.push({
          text: `\n[Attached file: ${att.name}]\n${att.textContent}\n[End of ${att.name}]\n`,
        });
      } else if (att.fileUri) {
        parts.push({
          fileData: {
            mimeType: att.mimeType,
            fileUri: att.fileUri,
          },
        });
      } else if (att.inlineBase64) {
        parts.push({
          inlineData: {
            mimeType: att.mimeType,
            data: att.inlineBase64,
          },
        });
      }
    }
  }

  if (msg.text && msg.text.trim()) {
    parts.push({ text: msg.text });
  } else if (parts.length === 0) {
    parts.push({ text: ' ' });
  }

  return parts;
}

/**
 * Simple context window management: preserves the most recent turns
 * within an approximate character budget so long conversations stay healthy.
 */
function trimConversationContext(messages: ChatMessage[], maxChars = 140_000): ChatMessage[] {
  const valid = messages.filter((m) => !m.isError);
  let total = 0;
  const kept: ChatMessage[] = [];
  for (let i = valid.length - 1; i >= 0; i--) {
    const m = valid[i];
    const len =
      (m.text?.length || 0) +
      (m.attachments?.reduce((acc, a) => acc + (a.textContent?.length || 400), 0) || 0);
    if (kept.length >= 2 && total + len > maxChars) break;
    kept.unshift(m);
    total += len;
  }
  return kept;
}

export interface StreamCallbacks {
  onChunk: (deltaText: string, accumulatedText: string) => void;
  onThoughtChunk?: (accumulatedThought: string) => void;
  onSources?: (sources: GroundingSource[]) => void;
  onMedia?: (media: GeneratedMedia) => void;
}

export interface StreamRequestParams {
  apiKey: string;
  model: GeminiModelInfo;
  messages: ChatMessage[];
  settings: AppSettings;
  tools: ToolOptions;
  signal: AbortSignal;
  callbacks: StreamCallbacks;
}

export async function streamChatResponse(params: StreamRequestParams): Promise<{
  text: string;
  thoughtText: string;
  sources: GroundingSource[];
  media: GeneratedMedia[];
}> {
  const { apiKey, model, messages, settings, tools, signal, callbacks } = params;
  const cleanKey = apiKey.trim();

  const history = trimConversationContext(messages);
  const contents = history.map((msg) => ({
    role: msg.role,
    parts: buildContentParts(msg),
  }));

  const body: Record<string, unknown> = { contents };

  // Build system instruction
  const instructionParts: string[] = [];
  if (settings.systemInstruction.trim()) {
    instructionParts.push(settings.systemInstruction.trim());
  }
  if (settings.responseLanguage && settings.responseLanguage !== 'auto') {
    instructionParts.push(`Respond in ${settings.responseLanguage}.`);
  }
  if (instructionParts.length > 0 && !model.id.toLowerCase().includes('gemma')) {
    body.systemInstruction = {
      parts: [{ text: instructionParts.join('\n\n') }],
    };
  }

  // Generation config
  const generationConfig: Record<string, unknown> = {};
  if (settings.temperature !== null && Number.isFinite(settings.temperature)) {
    generationConfig.temperature = settings.temperature;
  }
  if (settings.maxOutputTokens !== null && settings.maxOutputTokens > 0) {
    generationConfig.maxOutputTokens = settings.maxOutputTokens;
  }
  if (tools.imageGeneration && model.capabilities.imageGeneration) {
    generationConfig.responseModalities = ['TEXT', 'IMAGE'];
  }
  if (tools.structuredJson && model.capabilities.structuredJson && !tools.imageGeneration) {
    generationConfig.responseMimeType = 'application/json';
    if (tools.jsonSchemaText.trim()) {
      try {
        generationConfig.responseSchema = JSON.parse(tools.jsonSchemaText);
      } catch {
        // Ignore invalid user schema text gracefully
      }
    }
  }
  if (tools.thinkingLevel !== 'default' && model.capabilities.thinking) {
    const budgetMap = { low: 512, medium: 2048, high: 8192 };
    generationConfig.thinkingConfig = {
      thinkingBudget: budgetMap[tools.thinkingLevel],
      includeThoughts: true,
    };
  }
  if (Object.keys(generationConfig).length > 0) {
    body.generationConfig = generationConfig;
  }

  // Google Search grounding tool
  if (tools.searchGrounding && model.capabilities.searchGrounding && !tools.structuredJson) {
    body.tools = [{ google_search: {} }];
  }

  const endpoint = `${GEMINI_BASE}/models/${encodeURIComponent(model.id)}:streamGenerateContent?alt=sse`;

  let res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': cleanKey,
    },
    body: JSON.stringify(body),
    signal,
  });

  // If a model rejects an optional parameter like thinkingConfig or temperature, retry once without it
  if (!res.ok && res.status === 400) {
    const errText = await res.clone().text().catch(() => '');
    const lower = errText.toLowerCase();
    if (
      lower.includes('thinking') ||
      lower.includes('temperature') ||
      lower.includes('google_search') ||
      lower.includes('systeminstruction')
    ) {
      const fallbackBody: Record<string, unknown> = { contents };
      if (tools.imageGeneration && model.capabilities.imageGeneration) {
        fallbackBody.generationConfig = { responseModalities: ['TEXT', 'IMAGE'] };
      }
      res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': cleanKey,
        },
        body: JSON.stringify(fallbackBody),
        signal,
      });
    }
  }

  if (!res.ok) {
    let errMsg = '';
    try {
      const errJson = await res.json();
      errMsg = errJson?.error?.message || '';
    } catch {
      errMsg = res.statusText;
    }
    throw classifyGeminiError(new Error(errMsg), res.status, cleanKey);
  }

  if (!res.body) {
    throw classifyGeminiError(new Error('Empty response stream from Gemini API.'), undefined, cleanKey);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  let fullThought = '';
  const sourceMap = new Map<string, GroundingSource>();
  const mediaList: GeneratedMedia[] = [];

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;

      let chunk: Record<string, unknown>;
      try {
        chunk = JSON.parse(payload);
      } catch {
        continue;
      }

      const promptFeedback = chunk.promptFeedback as { blockReason?: string } | undefined;
      if (promptFeedback?.blockReason) {
        throw classifyGeminiError(
          new Error(`Blocked by safety filter (${promptFeedback.blockReason}).`),
          undefined,
          cleanKey
        );
      }

      const candidates = chunk.candidates as Array<{
        finishReason?: string;
        content?: {
          parts?: Array<{
            text?: string;
            thought?: boolean;
            inlineData?: { mimeType?: string; data?: string };
          }>;
        };
        groundingMetadata?: {
          groundingChunks?: Array<{
            web?: { uri?: string; title?: string };
          }>;
        };
      }> | undefined;

      const candidate = candidates?.[0];
      if (!candidate) continue;

      if (candidate.finishReason === 'SAFETY' || candidate.finishReason === 'PROHIBITED_CONTENT') {
        if (!fullText) {
          throw classifyGeminiError(
            new Error('Response blocked by safety filters.'),
            undefined,
            cleanKey
          );
        }
      }

      const parts = candidate.content?.parts ?? [];
      for (const part of parts) {
        if (part.thought && part.text) {
          fullThought += part.text;
          callbacks.onThoughtChunk?.(fullThought);
        } else if (part.text) {
          fullText += part.text;
          callbacks.onChunk(part.text, fullText);
        } else if (part.inlineData?.data && part.inlineData?.mimeType) {
          const mediaItem: GeneratedMedia = {
            mimeType: part.inlineData.mimeType,
            dataUrl: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`,
          };
          mediaList.push(mediaItem);
          callbacks.onMedia?.(mediaItem);
        }
      }

      const groundingChunks = candidate.groundingMetadata?.groundingChunks ?? [];
      let addedSource = false;
      for (const gc of groundingChunks) {
        if (gc.web?.uri && !sourceMap.has(gc.web.uri)) {
          sourceMap.set(gc.web.uri, {
            url: gc.web.uri,
            title: gc.web.title || new URL(gc.web.uri).hostname,
          });
          addedSource = true;
        }
      }
      if (addedSource) {
        callbacks.onSources?.(Array.from(sourceMap.values()));
      }
    }
  }

  return {
    text: fullText,
    thoughtText: fullThought,
    sources: Array.from(sourceMap.values()),
    media: mediaList,
  };
}

/**
 * Generates an image via Gemini image generation models discovered for the user's API key.
 */
export async function generateImageWithGemini(
  apiKey: string,
  modelId: string,
  prompt: string,
  referenceImages: Attachment[] = [],
  signal?: AbortSignal
): Promise<{ text: string; media: GeneratedMedia[] }> {
  const cleanKey = apiKey.trim();
  const parts: Array<Record<string, unknown>> = [];
  for (const att of referenceImages) {
    if (att.kind === 'image' && att.inlineBase64) {
      parts.push({
        inlineData: { mimeType: att.mimeType, data: att.inlineBase64 },
      });
    }
  }
  parts.push({ text: prompt });

  const res = await fetch(
    `${GEMINI_BASE}/models/${encodeURIComponent(modelId)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cleanKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseModalities: ['TEXT', 'IMAGE'],
        },
      }),
      signal,
    }
  );

  if (!res.ok) {
    let errMsg = '';
    try {
      const json = await res.json();
      errMsg = json?.error?.message || '';
    } catch {
      errMsg = res.statusText;
    }
    throw classifyGeminiError(new Error(errMsg), res.status, cleanKey);
  }

  const data = await res.json();
  const outParts = data?.candidates?.[0]?.content?.parts ?? [];
  let text = '';
  const media: GeneratedMedia[] = [];

  for (const p of outParts) {
    if (p.text) text += p.text;
    if (p.inlineData?.data && p.inlineData?.mimeType) {
      media.push({
        mimeType: p.inlineData.mimeType,
        dataUrl: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`,
      });
    }
  }

  return { text, media };
}
