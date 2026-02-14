export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

let token = '';

export function setToken(next: string) {
  token = next;
}

export function clearToken() {
  token = '';
}

export function getToken() {
  return token;
}

export function withAccessToken(path: string): string {
  return path;
}

export async function api<T>(path: string, method: HttpMethod = 'GET', body?: unknown): Promise<T> {
  const resp = await fetch(path, {
    method,
    credentials: 'include',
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
