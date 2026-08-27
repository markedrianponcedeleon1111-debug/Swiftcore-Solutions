export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export function getCsrfToken() {
  if (typeof document === 'undefined') return null;

  const match = document.cookie.match(
    /(?:^|;\s*)swiftcore_csrf=([^;]+)/
  );

  return match ? decodeURIComponent(match[1]) : null;
}

async function ensureCsrfToken() {
  let token = getCsrfToken();

  if (token) return token;

  const res = await fetch(`${API_URL}/health`, {
    method: 'GET',
    credentials: 'include',
  });

  if (!res.ok) {
    throw new Error('Unable to initialize security token.');
  }

  token = getCsrfToken();

  if (!token) {
    throw new Error('CSRF token was not received from the server.');
  }

  return token;
}

export async function apiRequest(
  path,
  { method = 'GET', body, ...rest } = {}
) {
  const headers = {
    'Content-Type': 'application/json',
  };

  if (method !== 'GET') {
    const csrfToken = await ensureCsrfToken();
    headers['X-CSRF-Token'] = csrfToken;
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
