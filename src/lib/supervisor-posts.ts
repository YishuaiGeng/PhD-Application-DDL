export interface SupervisorPost {
  id: string;
  advisor_name: string;
  affiliation: string;
  field: string;
  admission_year: number;
  quota: number;
  deadline: string;
  contact_email: string;
  source_url: string;
  description: string;
  created_at: string;
}

const baseUrl = import.meta.env.PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, '');
const publishableKey = import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
export const supervisorPostsEnabled = Boolean(baseUrl && publishableKey);

export class SupervisorApiError extends Error {
  constructor(public readonly status: number, public readonly code?: string) {
    super(`Supervisor API returned ${status}`);
  }
}

async function request<Result>(path: string, body: Record<string, unknown>, token?: string): Promise<Result> {
  if (!baseUrl || !publishableKey) throw new Error('Supervisor API is not configured');
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      apikey: publishableKey,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new SupervisorApiError(response.status, error?.code);
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : null) as Result;
}

export function supervisorRpc<Result>(name: string, args: Record<string, unknown> = {}, token?: string) {
  return request<Result>(`/rest/v1/rpc/${name}`, args, token);
}

export async function signInReviewer(email: string, password: string) {
  const result = await request<{ access_token: string }>('/auth/v1/token?grant_type=password', { email, password });
  return result.access_token;
}

export function signOutReviewer(token: string) {
  return request<void>('/auth/v1/logout?scope=local', {}, token);
}

export function todayInShanghai() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', dateStyle: 'short' }).format(new Date());
}

export function sourceLink(value: string) {
  try {
    const url = new URL(value);
    if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) return url.href;
  } catch {
    return undefined;
  }
}
