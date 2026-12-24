export class ApiError extends Error {
  constructor(message: string, public status: number, public fields: Record<string, string[]> = {}, public passwordRequired = false) { super(message); }
}
let token: string | null = null;
let expired: () => void = () => {};
export function configureSession(value: string | null, onExpired?: () => void) { token = value; if (onExpired) expired = onExpired; }
export async function request<T = any>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!base || (!__DEV__ && !base.startsWith('https://'))) throw new Error('Configure a secure EXPO_PUBLIC_API_URL before using the application.');
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort);
  const timeout = setTimeout(abort, 20000);
  try {
    const multipart = body instanceof FormData;
    const result = await fetch(`${base}/${path}`, { method, headers: { Accept: 'application/json', ...(multipart ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : multipart ? body : JSON.stringify(body), signal: controller.signal });
    const data = result.status === 204 ? {} : await result.json();
    if (!result.ok) {
      if (result.status === 401 && token) expired();
      throw new ApiError(data.message || 'Unable to complete your request.', result.status, data.errors, data.password_change_required);
    }
    return data;
  } finally { clearTimeout(timeout); signal?.removeEventListener('abort', abort); }
}
export const api = <T = any>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal) => request<T>(`v1/mobile/${path}`, method, body, signal);
export function queryString(values: Record<string, string | number | undefined>) { return Object.entries(values).filter(([,v]) => v !== undefined && v !== '').map(([k,v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&'); }
export type Match = { id: number; full_name: string; profile_id?: string; registration_number?: string; photo_url?: string; age?: number; height?: string; city?: string; education?: string; profession?: string; verified?: boolean; about?: string; religion?: string; caste?: string; mother_tongue?: string; marital_status?: string; interest_id?: number; match_reasons?: string[]; additional_photo_urls?: string[]; full_body_photo_url?: string; half_body_photo_url?: string; selfie_photo_url?: string; };
