const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';
const TOKEN = 'solenne.token';
export const getToken = () => localStorage.getItem(TOKEN);
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN, t) : localStorage.removeItem(TOKEN));

export class ApiError extends Error { constructor(public status: number, message: string, public details?: string[]) { super(message); } }

export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(BASE + path, { method, headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch { throw new ApiError(0, 'Can\'t reach the server'); }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) { setToken(null); window.dispatchEvent(new Event('solenne:signed-out')); }
    throw new ApiError(res.status, data.error ?? 'Request failed', data.details);
  }
  return data as T;
}

/** Uploads an image file/blob and returns its URL. */
export async function uploadImage(file: Blob, name = 'image.png'): Promise<string> {
  const f = new FormData(); f.append('file', file, name);
  const token = getToken();
  const res = await fetch(BASE + '/uploads', { method: 'POST', body: f, headers: token ? { authorization: `Bearer ${token}` } : {} });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'Upload failed');
  return data.url as string;
}
export const dataUrlToBlob = async (u: string) => (await fetch(u)).blob();
