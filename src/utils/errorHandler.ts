import type { AppError } from '../types';

/**
 * Strips anything resembling a Google API key from error strings before displaying.
 */
export function sanitizeErrorText(text: string, apiKey?: string): string {
  let clean = text || '';
  if (apiKey && apiKey.length >= 6) {
    clean = clean.split(apiKey).join('[hidden]');
  }
  clean = clean.replace(/AIza[0-9A-Za-z_-]{16,}/g, '[api-key]');
  clean = clean.replace(/key=[0-9A-Za-z_-]+/gi, 'key=[hidden]');
  return clean.trim();
}

export function classifyGeminiError(
  error: unknown,
  status?: number,
  apiKey?: string
): AppError {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return {
      code: 'CANCELLED',
      title: 'Request stopped',
      message: 'Generation was cancelled.',
      actionHint: 'none',
    };
  }

  const rawMsg =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? error.message
        : '';
  const msg = sanitizeErrorText(rawMsg, apiKey);
  const lower = msg.toLowerCase();

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      code: 'NETWORK',
      title: 'No internet connection',
      message: 'You appear to be offline. Reconnect to continue sending requests to the Gemini API.',
      actionHint: 'check_connection',
    };
  }

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed')
  ) {
    return {
      code: 'NETWORK',
      title: 'Connection failed',
      message: 'Could not reach generativelanguage.googleapis.com. Check your internet connection or VPN.',
      actionHint: 'check_connection',
    };
  }

  if (lower.includes('timeout') || lower.includes('timed out')) {
    return {
      code: 'TIMEOUT',
      title: 'Request timed out',
      message: 'The Gemini API took too long to respond. Please try again.',
      actionHint: 'retry',
    };
  }

  if (
    status === 401 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('invalid api key')
  ) {
    return {
      code: 'INVALID_KEY',
      title: 'Invalid API key',
      message: 'Google rejected this API key. Double-check the key you copied from Google AI Studio.',
      actionHint: 'change_key',
    };
  }

  if (
    status === 403 ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_service_blocked') ||
    lower.includes('access denied')
  ) {
    return {
      code: 'PERMISSION_DENIED',
      title: 'Permission denied',
      message: 'This API key does not have permission for this model or endpoint. Check your key restrictions in Google AI Studio.',
      actionHint: 'change_key',
    };
  }

  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    const isQuota =
      lower.includes('quota') ||
      lower.includes('billing') ||
      lower.includes('limit: 0') ||
      lower.includes('exceeded your current quota');
    if (isQuota) {
      return {
        code: 'QUOTA_EXHAUSTED',
        title: 'Quota exhausted',
        message: 'This model or API key has reached its available quota. Wait for quota reset, switch models, or check billing in Google AI Studio.',
        actionHint: 'select_model',
      };
    }
    return {
      code: 'RATE_LIMIT',
      title: 'Rate limit reached',
      message: 'Too many requests were sent in a short window. Please wait a moment and try again.',
      actionHint: 'retry',
    };
  }

  if (
    status === 404 ||
    lower.includes('is not found') ||
    lower.includes('not supported for generatecontent') ||
    lower.includes('model not found')
  ) {
    return {
      code: 'MODEL_UNAVAILABLE',
      title: 'Model unavailable',
      message: 'The selected model is not available for your API key or does not support this feature. Choose another model.',
      actionHint: 'select_model',
    };
  }

  if (lower.includes('safety') || lower.includes('prohibited_content') || lower.includes('blocked')) {
    return {
      code: 'SAFETY_BLOCKED',
      title: 'Response blocked',
      message: 'This response was blocked by Gemini safety filters. Try rephrasing your prompt.',
      actionHint: 'none',
    };
  }

  if (status && status >= 500) {
    return {
      code: 'SERVER_ERROR',
      title: 'Gemini server error',
      message: 'Google Gemini API experienced a temporary server issue. Please retry shortly.',
      actionHint: 'retry',
    };
  }

  return {
    code: 'UNKNOWN',
    title: 'Request failed',
    message: msg || 'An unexpected error occurred while communicating with the Gemini API.',
    actionHint: 'retry',
  };
}
