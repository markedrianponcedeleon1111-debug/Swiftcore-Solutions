export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

let csrfToken = null;

export function getCsrfToken() {
  if (csrfToken) return csrfToken;

  if (typeof document === 'undefined') return null;

  const match = document.cookie.match(
    /(?:^|;\s*)swiftcore_csrf=([^;]+)/
  );

  return match ? decodeURIComponent(match[1]) : null;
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
  const headers = {
    'Content-Type': 'application/json',
  };

  if (method !== 'GET') {
    const token = await ensureCsrfToken();
    headers['X-CSRF-Token'] = token;
  }

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: body ? JSON.stringify(body) : undefined,
    ...rest,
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
