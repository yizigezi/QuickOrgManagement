export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

let token = localStorage.getItem('qom_token') || '';

export function setToken(next: string) {
  token = next;
  localStorage.setItem('qom_token', next);
}

export function clearToken() {
  token = '';
  localStorage.removeItem('qom_token');
}

export function getToken() {
  return token;
}

export function withAccessToken(path: string): string {
  if (!token) return path;
  const url = new URL(path, window.location.origin);
  url.searchParams.set('access_token', token);
  return `${url.pathname}${url.search}${url.hash}`;
}

export async function api<T>(path: string, method: HttpMethod = 'GET', body?: unknown): Promise<T> {
  const resp = await fetch(path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(text || `Request failed: ${resp.status}`);
  }

  return (await resp.json()) as T;
}
