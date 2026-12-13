const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export async function apiFetch(path: string, token: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  return fetch(`${BACKEND_URL}${path}`, { ...init, headers });
}

export function fileUrl(path: string) {
  return `${BACKEND_URL}/api/files/${path}`;
}

export async function parseApi<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "सेवा उपलब्ध भएन");
  }
  return response.json() as Promise<T>;
}