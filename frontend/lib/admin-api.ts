import axios from 'axios';

const BASE = process.env.NEXT_PUBLIC_API_URL || '/api';

const adminHttp = axios.create({ baseURL: BASE });

adminHttp.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('bridge_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

adminHttp.interceptors.response.use(
  (r) => r,
  (err) => {
    const msg = err.response?.data?.error || err.message || 'خطای سرور';
    return Promise.reject(new Error(msg));
  }
);

export interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  totalMessages: number;
  recentMessages: number;
  newUsers: number;
  totalConversations: number;
  totalGroups: number;
  totalInvites: number;
  usedInviteCount: number;
  recentLogs: Array<{
    id: number;
    action: string;
    ip: string;
    createdAt: string;
    user: { username: string } | null;
  }>;
}

export interface LogItem {
  id: number;
  action: string;
  ip: string;
  meta: string | null;
  createdAt: string;
  user?: { username: string } | null;
}

export interface UserDetail {
  user: {
    id: number;
    username: string;
    displayName: string | null;
    role: string;
    isActive: boolean;
    allowSearch: boolean;
    createdAt: string;
    _count: { sentMessages: number; conversations: number };
  };
  recentLogs: LogItem[];
}

export const adminApi = {
  // ── آمار ──
  getStats: async (): Promise<AdminStats> => {
    const { data } = await adminHttp.get('/admin/stats');
    return data;
  },

  // ── کاربران ──
  getUsers: async (page = 1, search?: string, role?: string, isActive?: boolean) => {
    const params: Record<string, unknown> = { page };
    if (search)              params.search = search;
    if (role)                params.role = role;
    if (isActive !== undefined) params.isActive = isActive;
    const { data } = await adminHttp.get('/admin/users', { params });
    return data as {
      users: Array<{
        id: number; username: string; displayName: string | null;
        role: string; isActive: boolean; allowSearch: boolean;
        createdAt: string; _count: { sentMessages: number; conversations: number };
      }>;
      total: number; page: number; totalPages: number;
    };
  },

  getUserDetail: async (userId: number) => {
    const { data } = await adminHttp.get(`/admin/users/${userId}`);
    return data;
  },

  toggleUserActive: async (userId: number) => {
    const { data } = await adminHttp.patch(`/admin/users/${userId}/toggle-active`);
    return data;
  },

  changeUserRole: async (userId: number, role: string) => {
    const { data } = await adminHttp.patch(`/admin/users/${userId}/role`, { role });
    return data;
  },

  resetUserPassword: async (userId: number, newPassword: string) => {
    const { data } = await adminHttp.patch(`/admin/users/${userId}/reset-password`, { newPassword });
    return data;
  },

  deleteUser: async (userId: number) => {
    const { data } = await adminHttp.delete(`/admin/users/${userId}`);
    return data;
  },

  // ── کدهای دعوت ──
  getInviteCodes: async (page = 1) => {
    const { data } = await adminHttp.get('/admin/invites', { params: { page } });
    return data as {
      invites: Array<{
        id: number; code: string; maxUses: number; usedCount: number;
        isActive: boolean; createdAt: string; creator: { username: string };
      }>;
      total: number; totalPages: number;
    };
  },

  createInviteCode: async (maxUses = 5) => {
    const { data } = await adminHttp.post('/admin/invites', { maxUses });
    return data;
  },

  toggleInviteCode: async (inviteId: number) => {
    const { data } = await adminHttp.patch(`/admin/invites/${inviteId}/toggle`);
    return data;
  },

  deleteInviteCode: async (inviteId: number) => {
    const { data } = await adminHttp.delete(`/admin/invites/${inviteId}`);
    return data;
  },

  // ── لاگ‌ها ──
  getLogs: async (page = 1, userId?: number, action?: string) => {
    const params: Record<string, unknown> = { page };
    if (userId) params.userId = userId;
    if (action) params.action = action;
    const { data } = await adminHttp.get('/admin/logs', { params });
    return data as {
      logs: Array<{
        id: number; action: string; ip: string; meta: string | null;
        createdAt: string; user: { username: string } | null;
      }>;
      total: number; page: number; totalPages: number;
    };
  },
};
