import type {
  AirReading,
  ChatRequest,
  ChatResponse,
  LocationInput,
  PlanRequest,
  PlanResponse,
} from '../types';

// Allow enough time for free-tier backend cold starts (e.g. Render spin-up ~50s).
const DEFAULT_TIMEOUT_MS = 65_000;

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function getBaseUrl(): string {
  const configured = import.meta.env.VITE_API_URL as string | undefined;
  return (configured ?? '').replace(/\/+$/, '');
}

async function requestJson<T>(
  path: string,
  init: RequestInit,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError('You appear to be offline.', 0, 'offline');
  }

  const controller = new AbortController();
  const timerId = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${getBaseUrl()}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });

    if (!response.ok) {
      let code = 'upstream_error';
      let detail = `Request failed (${response.status}).`;
      try {
        const body = (await response.json()) as { error?: string; detail?: string };
        if (body.error) code = body.error;
        if (body.detail) detail = body.detail;
      } catch {
        // Keep generic message if error body is non-JSON.
      }
      throw new ApiError(detail, response.status, code);
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('This is taking longer than expected. Please try again.', 408, 'timeout');
    }
    throw new ApiError('Unable to connect to the server. Please try again.', 0, 'network_error');
  } finally {
    window.clearTimeout(timerId);
  }
}

export async function fetchAir(location: LocationInput): Promise<AirReading> {
  const params = new URLSearchParams();
  if (location.city.trim()) params.set('city', location.city.trim());
  if (location.locality.trim()) params.set('locality', location.locality.trim());
  if (location.lat !== null && location.lon !== null) {
    params.set('lat', String(location.lat));
    params.set('lon', String(location.lon));
  }
  return requestJson<AirReading>(`/api/air?${params.toString()}`, { method: 'GET' });
}

export async function createPlan(payload: PlanRequest): Promise<PlanResponse> {
  return requestJson<PlanResponse>('/api/plan', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function sendChat(payload: ChatRequest): Promise<ChatResponse> {
  return requestJson<ChatResponse>('/api/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
