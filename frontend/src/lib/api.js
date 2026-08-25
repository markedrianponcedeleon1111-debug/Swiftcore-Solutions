export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

// Reads the CSRF cookie set by the backend (see csrf.middleware.js on
// the server). It's deliberately not httpOnly so this can work — the
// whole point of the double-submit pattern is that only real,
// same-origin JavaScript can read it and echo it back.
export function getCsrfToken() {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)swiftcore_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Thin wrapper around fetch for talking to the Swiftcore API.
 * Throws an object with { message, fields } on failure so forms can
 * show both a general error and per-field errors.
 */
export async function apiRequest(path, { method = 'GET', body, ...rest } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (method !== 'GET') {
    const csrfToken = getCsrfToken();
    if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
  }

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    credentials: 'include', // sends cookies (session + CSRF) with every request
    body: body ? JSON.stringify(body) : undefined,
    ...rest,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const error = new Error(data.error || 'Something went wrong. Please try again.');
    error.fields = data.fields || {};
    error.status = res.status;
    throw error;
  }

  return data;
}
