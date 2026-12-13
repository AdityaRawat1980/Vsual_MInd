import { webEnv } from '@/config/env';
import { useAuthStore } from '@/store/authStore';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let activeSocketId: string | null = null;

export function setActiveSocketId(socketId: string | null): void {
  activeSocketId = socketId;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipJsonContentType?: boolean } = {}
): Promise<T> {
  const token = await useAuthStore.getState().getIdToken();
  const headers = new Headers(options.headers);

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!options.skipJsonContentType && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (activeSocketId) {
    headers.set('x-socket-id', activeSocketId);
  }

  const response = await fetch(`${webEnv.apiBaseUrl}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const err = data?.error;
    throw new ApiClientError(
      response.status,
      err?.code ?? 'API_ERROR',
      err?.message ?? `Request failed (${response.status})`,
      err?.details
    );
  }

  return data as T;
}
