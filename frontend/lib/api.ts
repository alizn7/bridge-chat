import type {
  AdminUser,
  Attachment,
  Conversation,
  InviteCode,
  LogEntry,
  Me,
  Message,
  Person,
  Service,
  Stats,
} from './types';

const BASE = (process.env.NEXT_PUBLIC_API_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'bridge_token';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
  }
}

export const getToken = () => (typeof window === 'undefined' ? null : localStorage.getItem(TOKEN_KEY));
export const setToken = (token: string) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem('bridge_user');
};

export const fileUrl = (id: string) => `${BASE}/uploads/${id}`;

const OFFLINE = 'به سرور وصل نشد. اینترنت را بررسی کنید';

const request = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(OFFLINE, 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error || 'سرور پاسخ نداد. کمی بعد دوباره امتحان کنید', res.status);
  return data as T;
};

const get = <T>(path: string, params?: Record<string, string | number | undefined>) => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) if (value !== undefined && value !== '') query.set(key, String(value));
  return request<T>('GET', query.size ? `${path}?${query}` : path);
};
const post = <T>(path: string, body?: unknown) => request<T>('POST', path, body);
const put = <T>(path: string, body?: unknown) => request<T>('PUT', path, body);
const patch = <T>(path: string, body?: unknown) => request<T>('PATCH', path, body);
const del = <T>(path: string) => request<T>('DELETE', path);

type Session = { token: string; user: Me };
type Paged = { total: number; page: number; totalPages: number };
export type MessagePage = { messages: Message[]; hasMore: boolean; hasNewer: boolean };
export type GroupPreview = {
  name: string;
  avatar: string | null;
  memberCount: number;
  onlineCount: number;
  ownerName: string | null;
  people: Person[];
  conversationId: number | null;
};

// XMLHttpRequest because fetch cannot report upload progress.
export const uploadFile = (
  file: Blob,
  name: string,
  fields: Record<string, string | number | undefined>,
  onProgress: (ratio: number) => void
) =>
  new Promise<{ id: string }>((resolve, reject) => {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) if (value !== undefined) form.set(key, String(value));
    form.set('file', file, name);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${BASE}/uploads`);
    xhr.setRequestHeader('Authorization', `Bearer ${getToken()}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onerror = () => reject(new ApiError(OFFLINE, 0));
    xhr.onload = () => {
      let data: { id?: string; error?: string } = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status < 300 && data.id) resolve({ id: data.id });
      else reject(new ApiError(data.error || (xhr.status === 413 ? 'حجم فایل زیاد است' : 'فایل فرستاده نشد'), xhr.status));
    };
    xhr.send(form);
  });

export const api = {
  login: (body: { username: string; password: string }) => post<Session>('/auth/login', body),
  register: (body: { username: string; password: string; displayName: string; inviteCode: string }) =>
    post<Session>('/auth/register', body),
  me: () => get<{ user: Me }>('/auth/me'),
  changePassword: (current: string, next: string, socketId?: string) =>
    post<{ token: string }>('/auth/password', { current, next, socketId }),
  updateMe: (body: Partial<Pick<Me, 'displayName' | 'avatar' | 'allowSearch'>>) => patch<{ user: Me }>('/users/me', body),
  searchUsers: (query: string) => get<{ users: Person[] }>('/users/search', { query }),

  conversations: () => get<{ conversations: Conversation[] }>('/conversations'),
  conversation: (id: number) => get<{ conversation: Conversation }>(`/conversations/${id}`),
  startDirect: (userId: number) => post<{ conversation: Conversation }>(`/conversations/direct/${userId}`),
  createGroup: (body: { name: string; avatar: string | null; memberIds: number[] }) =>
    post<{ conversation: Conversation }>('/conversations/group', body),
  updateGroup: (id: number, body: { name?: string; avatar?: string | null }) =>
    patch<{ conversation: Conversation }>(`/conversations/${id}`, body),
  previewInvite: (link: string) => get<{ group: GroupPreview }>(`/conversations/invite/${encodeURIComponent(link)}`),
  joinGroup: (link: string) => post<{ conversation: Conversation }>(`/conversations/join/${encodeURIComponent(link)}`),
  rotateInvite: (id: number) => post<{ conversation: Conversation }>(`/conversations/${id}/invite`),
  mute: (id: number, muted: boolean) => put<{ muted: boolean }>(`/conversations/${id}/mute`, { muted }),
  pin: (id: number, messageId: number | null) =>
    put<{ conversation: Conversation }>(`/conversations/${id}/pin`, { messageId }),
  removeMember: (id: number, userId: number) => del(`/conversations/${id}/members/${userId}`),
  media: (id: number) =>
    get<{ media: Array<Pick<Attachment, 'id' | 'name' | 'width' | 'height'> & { messageId: number }> }>(
      `/conversations/${id}/media`
    ),

  messages: (id: number, cursor: { before?: number; after?: number; around?: number } = {}) =>
    get<MessagePage>(`/conversations/${id}/messages`, cursor),
  searchMessages: (q: string, conversationId?: number) =>
    get<{ messages: Message[] }>('/messages/search', { q, conversationId }),
  editMessage: (id: number, content: string) => patch<{ message: Message }>(`/messages/${id}`, { content }),
  deleteMessage: (id: number) => del<{ message: Message }>(`/messages/${id}`),
  react: (id: number, emoji: string) => put<{ message: Message }>(`/messages/${id}/reactions`, { emoji }),

  myInvite: () => get<{ invite: InviteCode | null }>('/invites/mine'),
  createMyInvite: () => post<{ invite: InviteCode }>('/invites/mine'),

  admin: {
    stats: () => get<Stats>('/admin/stats'),
    services: () => get<{ services: Service[] }>('/admin/services'),
    users: (page: number, search: string, role: string) =>
      get<Paged & { users: AdminUser[] }>('/admin/users', { page, search, role }),
    user: (id: number) => get<{ user: AdminUser; logs: LogEntry[] }>(`/admin/users/${id}`),
    toggleActive: (id: number) => patch<{ user: AdminUser }>(`/admin/users/${id}/toggle-active`),
    changeRole: (id: number, role: string) => patch<{ user: AdminUser }>(`/admin/users/${id}/role`, { role }),
    resetPassword: (id: number, password: string) => patch(`/admin/users/${id}/reset-password`, { password }),
    deleteUser: (id: number) => del(`/admin/users/${id}`),
    invites: (page: number) => get<Paged & { invites: InviteCode[] }>('/admin/invites', { page }),
    createInvite: (maxUses: number) => post<{ invite: InviteCode }>('/admin/invites', { maxUses }),
    toggleInvite: (id: number) => patch<{ invite: InviteCode }>(`/admin/invites/${id}/toggle`),
    deleteInvite: (id: number) => del(`/admin/invites/${id}`),
    logs: (page: number, group: string) => get<Paged & { logs: LogEntry[] }>('/admin/logs', { page, group }),
  },
};
