import type { Attachment, AttachmentKind, GeminiModelInfo } from '../types';

export const MAX_INLINE_BYTES = 10 * 1024 * 1024; // 10 MB inline base64 threshold
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB max via Files API

const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'csv', 'tsv', 'json', 'yaml', 'yml', 'xml',
  'html', 'htm', 'css', 'scss', 'js', 'jsx', 'ts', 'tsx', 'py', 'java',
  'kt', 'kts', 'swift', 'c', 'cpp', 'h', 'cs', 'go', 'rs', 'php', 'rb',
  'sql', 'sh', 'bash', 'env', 'log', 'ini', 'toml', 'gradle',
]);

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function inferMimeType(file: File): string {
  if (file.type) {
    if (file.type === 'audio/mp3') return 'audio/mpeg';
    if (file.type === 'audio/x-wav' || file.type === 'audio/wave') return 'audio/wav';
    return file.type;
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'heic') return 'image/heic';
  if (ext === 'mp3') return 'audio/mpeg';
  if (ext === 'wav') return 'audio/wav';
  if (ext === 'ogg') return 'audio/ogg';
  if (ext === 'm4a') return 'audio/mp4';
  if (ext === 'mp4') return 'video/mp4';
  if (ext === 'webm') return 'video/webm';
  if (ext === 'mov') return 'video/quicktime';
  if (ext === 'json') return 'application/json';
  if (ext === 'csv') return 'text/csv';
  if (ext === 'md' || ext === 'markdown') return 'text/markdown';
  if (TEXT_EXTENSIONS.has(ext)) return 'text/plain';
  return 'application/octet-stream';
}

export function classifyAttachmentKind(file: File, mimeType: string): AttachmentKind | null {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType.startsWith('video/')) return 'video';
  if (
    mimeType.startsWith('text/') ||
    mimeType === 'application/json' ||
    mimeType === 'application/xml' ||
    TEXT_EXTENSIONS.has(ext)
  ) {
    return 'text';
  }
  return null;
}

export function validateAttachmentForModel(
  kind: AttachmentKind,
  size: number,
  model?: GeminiModelInfo | null
): { ok: boolean; reason?: string } {
  if (size > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      reason: `File is too large (${formatFileSize(size)}). Maximum supported size is ${formatFileSize(MAX_UPLOAD_BYTES)}.`,
    };
  }
  if (!model) return { ok: true };
  if (kind === 'image' && !model.capabilities.vision) {
    return {
      ok: false,
      reason: `${model.displayName} does not report image input support. Choose a multimodal model.`,
    };
  }
  if (kind === 'audio' && !model.capabilities.audioInput) {
    return {
      ok: false,
      reason: `${model.displayName} does not report audio input support. Choose a multimodal model.`,
    };
  }
  if (kind === 'video' && !model.capabilities.videoInput) {
    return {
      ok: false,
      reason: `${model.displayName} does not report video input support. Choose a multimodal model.`,
    };
  }
  if (kind === 'pdf' && !model.capabilities.pdf) {
    return {
      ok: false,
      reason: `${model.displayName} does not report PDF support. Choose a multimodal model.`,
    };
  }
  return { ok: true };
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read text file.'));
    reader.readAsText(file, 'utf-8');
  });
}

export function stripDataUrlPrefix(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

export async function prepareAttachment(
  file: File,
  model?: GeminiModelInfo | null
): Promise<Attachment> {
  const id = `att_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const mimeType = inferMimeType(file);
  const kind = classifyAttachmentKind(file, mimeType);

  if (!kind) {
    return {
      id,
      name: file.name,
      mimeType,
      size: file.size,
      kind: 'text',
      uploadStatus: 'error',
      errorMessage: 'Unsupported file format. Try images, PDF, text/code files, audio, or video.',
    };
  }

  const validation = validateAttachmentForModel(kind, file.size, model);
  if (!validation.ok) {
    return {
      id,
      name: file.name,
      mimeType,
      size: file.size,
      kind,
      uploadStatus: 'error',
      errorMessage: validation.reason,
    };
  }

  if (kind === 'text') {
    const textContent = await readFileAsText(file);
    return {
      id,
      name: file.name,
      mimeType,
      size: file.size,
      kind,
      textContent: textContent.slice(0, 120_000),
      uploadStatus: 'ready',
    };
  }

  if (file.size <= MAX_INLINE_BYTES) {
    const dataUrl = await readFileAsDataUrl(file);
    return {
      id,
      name: file.name,
      mimeType,
      size: file.size,
      kind,
      dataUrl,
      inlineBase64: stripDataUrlPrefix(dataUrl),
      uploadStatus: 'ready',
    };
  }

  // Larger media files are marked for Files API upload before sending
  const previewUrl = kind === 'image' ? await readFileAsDataUrl(file).catch(() => undefined) : undefined;
  return {
    id,
    name: file.name,
    mimeType,
    size: file.size,
    kind,
    dataUrl: previewUrl,
    uploadStatus: 'ready',
  };
}
