import type { AuthResponse, ProfileChanges, SpecializationOption, User } from './types';

const API_URL = (import.meta.env?.VITE_API_URL ?? 'https://inai-col3.fishrungames.com').replace(/\/$/, '');
const ACCESS_KEY = 'band_profile_access';
const LOGOUT_KEY = 'band_profile_logged_out';
export const SESSION_EXPIRED_EVENT = 'band-profile-session-expired';

let accessToken: string | null = sessionStorage.getItem(ACCESS_KEY);
let refreshPromise: Promise<string> | null = null;
let sessionVersion = 0;

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function errorMessage(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(errorMessage).join(' ');
  if (value && typeof value === 'object') {
    return Object.entries(value)
      .map(([key, item]) => {
        const text = errorMessage(item);
        const labels: Record<string, string> = {
          username: 'Логин', password: 'Пароль', first_name: 'Имя',
          specialization: 'Специализация', bio: 'О себе', fee: 'Гонорар'
        };
        return labels[key] ? `${labels[key]}: ${text}` : text;
      })
      .join(' ');
  }
  return '';
}

async function fetchJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      credentials: 'include',
      signal: AbortSignal.timeout(15_000)
    });
  } catch {
    throw new ApiError('Не удалось связаться с сервером. Проверьте соединение и попробуйте снова.', 0);
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(errorMessage(body) || `Ошибка сервера (${response.status}).`, response.status);
  }
  return body as T;
}

function saveToken(token: string): void {
  accessToken = token;
  sessionStorage.setItem(ACCESS_KEY, token);
  sessionStorage.removeItem(LOGOUT_KEY);
}

function clearToken(): void {
  sessionVersion += 1;
  accessToken = null;
  sessionStorage.removeItem(ACCESS_KEY);
}

export function refreshAccessToken(): Promise<string> {
  if (refreshPromise) return refreshPromise;
  const version = sessionVersion;

  const pending = fetchJson<{ access: string }>('/api/token/refresh/', { method: 'POST' })
    .then((data) => {
      if (version !== sessionVersion) throw new ApiError('Сессия завершена.', 401);
      if (!data || typeof data.access !== 'string') {
        throw new ApiError('Сервер не вернул access token.', 502);
      }
      saveToken(data.access);
      return data.access;
    })
    .finally(() => {
      if (refreshPromise === pending) refreshPromise = null;
    });

  refreshPromise = pending;
  return pending;
}

function expireSession(): void {
  clearToken();
  sessionStorage.setItem(LOGOUT_KEY, '1');
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

async function authorizedRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const version = sessionVersion;
  function checkSession() {
    if (version !== sessionVersion) throw new ApiError('Сессия завершена.', 401);
  }
  async function send(token: string | null) {
    const headers = new Headers(options.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const data = await fetchJson<T>(path, { ...options, headers });
    checkSession();
    return data;
  }

  const originalToken = accessToken;
  try {
    return await send(originalToken);
  } catch (error) {
    checkSession();
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
  }

  try {
    // A parallel request may already have refreshed the access token.
    const token = accessToken && accessToken !== originalToken
      ? accessToken
      : await refreshAccessToken();
    return await send(token);
  } catch (error) {
    checkSession();
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      expireSession();
    }
    throw error;
  }
}

export async function authenticate(
  mode: 'login' | 'register', username: string, password: string
): Promise<User> {
  const data = await fetchJson<AuthResponse>(`/api/${mode}/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  if (!data || typeof data.access !== 'string') {
    throw new ApiError('Сервер не вернул access token.', 502);
  }
  sessionVersion += 1;
  saveToken(data.access);
  return data.user ?? getProfile();
}

export async function restoreSession(): Promise<User | null> {
  if (sessionStorage.getItem(LOGOUT_KEY)) return null;
  try {
    if (!accessToken) await refreshAccessToken();
    return await getProfile();
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      clearToken();
      return null;
    }
    throw error;
  }
}

export function getProfile(): Promise<User> {
  return authorizedRequest<User>('/api/profile/');
}

export function updateProfile(changes: ProfileChanges): Promise<User> {
  return authorizedRequest<User>('/api/profile/', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(changes)
  });
}

export function getSpecializations(): Promise<SpecializationOption[]> {
  return fetchJson<SpecializationOption[]>('/api/specializations/');
}

export async function logout(): Promise<void> {
  const token = accessToken;
  clearToken();
  sessionStorage.setItem(LOGOUT_KEY, '1');
  await fetchJson('/api/logout/', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined
  });
}
