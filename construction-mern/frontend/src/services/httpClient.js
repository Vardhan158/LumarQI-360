export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1';

let inMemoryCsrfToken = '';

function readCookie(name) {
  if (typeof document === 'undefined' || !document.cookie) {
    return '';
  }
  const prefix = `${name}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      try {
        return decodeURIComponent(trimmed.slice(prefix.length));
      } catch {
        return trimmed.slice(prefix.length);
      }
    }
  }
  return '';
}

export function getCsrfToken() {
  return readCookie('XSRF-TOKEN') || inMemoryCsrfToken;
}

export function setCsrfToken(token) {
  inMemoryCsrfToken = typeof token === 'string' ? token : '';
}

export function clearCsrfToken() {
  inMemoryCsrfToken = '';
}

export async function apiFetch(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const headers = { ...(options.headers || {}) };

  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (isMutation) {
    const csrf = getCsrfToken();
    if (csrf) {
      headers['x-csrf-token'] = csrf;
    }
  }

  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  return fetch(url, {
    ...options,
    method,
    headers,
    credentials: 'include',
  });
}

export async function parseApiResponse(response, fallbackMessage) {
  const data = await response.json().catch(() => ({}));
  if (data && typeof data.csrfToken === 'string' && data.csrfToken) {
    setCsrfToken(data.csrfToken);
  }
  if (!response.ok) {
    const err = new Error(data.error || fallbackMessage);
    err.code = data.code;
    err.status = response.status;
    err.details = data.details;
    err.fields = data.fields;
    err.holds = data.holds;
    throw err;
  }
  return data;
}

export async function fetchApiBlob(path, fallbackMessage) {
  const response = await apiFetch(path, { method: 'GET' });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const err = new Error(data.error || fallbackMessage);
    err.code = data.code;
    err.status = response.status;
    throw err;
  }
  const blob = await response.blob();
  const contentType =
    response.headers.get('Content-Type') || blob.type || 'application/octet-stream';
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = /filename="([^"]+)"/.exec(disposition);
  return {
    blob,
    contentType,
    fileName: match?.[1] || 'document',
  };
}
