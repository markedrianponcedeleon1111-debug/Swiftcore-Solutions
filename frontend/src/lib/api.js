export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

let csrfToken = null;
const ACCESS_TOKEN_KEY = 'swiftcore_access_token';

export function getAccessToken() {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(ACCESS_TOKEN_KEY);
}

export function setAccessToken(token) {
  if (typeof window === 'undefined') return;
  if (token) window.sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
  else window.sessionStorage.removeItem(ACCESS_TOKEN_KEY);
}

export function getCsrfToken() {
  return csrfToken;
}

async function ensureCsrfToken() {
  const existingToken = getCsrfToken();

  if (existingToken) {
    return existingToken;
  }

  const res = await fetch(`${API_URL}/csrf`, {
    method: 'GET',
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok || !data.csrfToken) {
    throw new Error('CSRF token was not received from the server.');
  }

  csrfToken = data.csrfToken;

  return csrfToken;
}

export async function apiRequest(
  path,
  { method = 'GET', body, ...rest } = {}
) {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  // Browsers must set the multipart boundary themselves; forcing a JSON
  // content type here is why uploads can fail before reaching Multer.
  const headers = isFormData ? {} : { 'Content-Type': 'application/json' };

  const accessToken = getAccessToken();
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  if (method !== 'GET') {
    const token = await ensureCsrfToken();
    headers['X-CSRF-Token'] = token;
  }

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
    ...rest,
    headers: { ...headers, ...(rest.headers || {}) },
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const error = new Error(
      data.error || 'Something went wrong. Please try again.'
    );

    error.fields = data.fields || {};
    error.status = res.status;

    throw error;
  }

  return data;
}
