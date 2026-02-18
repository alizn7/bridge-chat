const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost/api';

const getToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('bridge_token');
};

interface RequestOptions extends RequestInit {
  noAuth?: boolean;
}

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { noAuth = false, ...fetchOptions } = options;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(fetchOptions.headers as Record<string, string>),
  };

  if (!noAuth) {
    const token = getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...fetchOptions,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'خطای ناشناخته');
  }

  return data as T;
}

export const api = {
  // Auth
  register: (body: { username: string; password: string; displayName?: string; inviteCode: string }) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(body), noAuth: true }),

  login: (body: { username: string; password: string }) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(body), noAuth: true }),

  getMe: () => request('/auth/me'),

  // Users
  searchUsers: (query: string) =>
    request<{ users: Array<{ id: number; username: string; displayName: string | null }> }>(
      `/users/search?query=${encodeURIComponent(query)}`
    ),

  updateVisibility: (allowSearch: boolean) =>
    request('/users/visibility', { method: 'PATCH', body: JSON.stringify({ allowSearch }) }),

  // Conversations
  getConversations: () => request('/conversations'),

  startDirectChat: (userId: number) =>
    request(`/conversations/direct/${userId}`, { method: 'POST' }),

  createGroup: (name: string, memberIds: number[]) =>
    request('/conversations/group', { method: 'POST', body: JSON.stringify({ name, memberIds }) }),

  joinGroup: (inviteLink: string) =>
    request(`/conversations/join/${inviteLink}`, { method: 'POST' }),

  getMessages: (conversationId: number, page = 1) =>
    request(`/conversations/${conversationId}/messages?page=${page}`),

  // Invites
  createInviteCode: (maxUses = 5) =>
    request('/invites', { method: 'POST', body: JSON.stringify({ maxUses }) }),

  getInviteCodes: () => request('/invites'),
};
