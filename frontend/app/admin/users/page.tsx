'use client';

import { useEffect, useState, useCallback } from 'react';
import { adminApi } from '@/lib/admin-api';
import {
  Search, UserCheck, UserX, Shield, User,
  RefreshCw, ChevronRight, ChevronLeft,
  MoreVertical, Key, Trash2
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { faIR as fa } from 'date-fns/locale';

interface AdminUser {
  id: number;
  username: string;
  displayName: string | null;
  role: string;
  isActive: boolean;
  allowSearch: boolean;
  createdAt: string;
  _count: { sentMessages: number; conversations: number };
}

type FilterRole   = 'ALL' | 'USER' | 'ADMIN';
type FilterActive = 'ALL' | 'true' | 'false';

export default function UsersPage() {
  const [users, setUsers]       = useState<AdminUser[]>([]);
  const [total, setTotal]       = useState(0);
  const [page, setPage]         = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [role, setRole]         = useState<FilterRole>('ALL');
  const [isActive, setIsActive] = useState<FilterActive>('ALL');
  const [actionUser, setActionUser] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getUsers(
        page,
        search || undefined,
        role === 'ALL' ? undefined : role,
        isActive === 'ALL' ? undefined : isActive === 'true'
      );
      setUsers(res.users);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [page, search, role, isActive]);

  useEffect(() => { load(); }, [load]);

  // debounce search
  useEffect(() => {
    const t = setTimeout(() => { setPage(1); load(); }, 400);
    return () => clearTimeout(t);
  }, [search]);

  const toggleActive = async (userId: number) => {
    try {
      await adminApi.toggleUserActive(userId);
      load();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'خطا');
    }
  };

  const changeRole = async (userId: number, newRole: string) => {
    if (!confirm(`آیا مطمئنید؟ نقش به ${newRole} تغییر می‌کند.`)) return;
    try {
      await adminApi.changeUserRole(userId, newRole);
      load();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'خطا');
    }
  };

  const resetPassword = async (userId: number) => {
    const pw = prompt('رمز جدید (حداقل ۶ کاراکتر):');
    if (!pw || pw.length < 6) return;
    try {
      await adminApi.resetUserPassword(userId, pw);
      alert('رمز عبور با موفقیت تغییر کرد');
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'خطا');
    }
  };

  const deleteUser = async (userId: number, username: string) => {
    if (!confirm(`حذف کاربر @${username}؟ این عمل برگشت‌ناپذیر است!`)) return;
    try {
      await adminApi.deleteUser(userId);
      load();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'خطا');
    }
  };

  return (
    <div className="p-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">کاربران</h1>
          <p className="text-[var(--text-muted)] text-sm mt-1">
            {total.toLocaleString('fa-IR')} کاربر ثبت‌نام کرده
          </p>
        </div>
        <button
          onClick={load}
          className="p-2 text-[var(--text-secondary)] hover:text-white hover:bg-[var(--bg-hover)] rounded-xl transition-colors"
        >
          <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <div className="relative flex-1 min-w-48">
          <Search size={15} className="absolute right-3 top-3 text-[var(--text-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو username یا نام..."
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border)] rounded-xl pr-9 pl-4 py-2.5 text-sm text-white placeholder-[var(--text-muted)] outline-none focus:border-[var(--accent)] transition-colors"
            dir="rtl"
          />
        </div>
        <select
          value={role}
          onChange={(e) => { setRole(e.target.value as FilterRole); setPage(1); }}
          className="bg-[var(--bg-elevated)] border border-[var(--border)] rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-[var(--accent)] cursor-pointer"
        >
          <option value="ALL">همه نقش‌ها</option>
          <option value="USER">کاربر عادی</option>
          <option value="ADMIN">ادمین</option>
        </select>
        <select
          value={isActive}
          onChange={(e) => { setIsActive(e.target.value as FilterActive); setPage(1); }}
          className="bg-[var(--bg-elevated)] border border-[var(--border)] rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-[var(--accent)] cursor-pointer"
        >
          <option value="ALL">همه وضعیت‌ها</option>
          <option value="true">فعال</option>
          <option value="false">غیرفعال</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-[var(--text-muted)] text-sm animate-pulse">
            در حال بارگذاری...
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center text-[var(--text-muted)] text-sm">
            کاربری پیدا نشد
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--border)] text-right">
                  <th className="px-5 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide">کاربر</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide">نقش</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide">وضعیت</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide">فعالیت</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide">تاریخ</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]/50">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[var(--bg-hover)] transition-colors">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0 ${u.role === 'ADMIN' ? 'bg-amber-500' : 'bg-blue-600'}`}>
                          {u.username[0].toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-white">
                            {u.displayName || u.username}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">@{u.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${
                        u.role === 'ADMIN'
                          ? 'bg-amber-500/15 text-amber-400 border border-amber-500/20'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border)]'
                      }`}>
                        {u.role === 'ADMIN' ? <Shield size={11} /> : <User size={11} />}
                        {u.role === 'ADMIN' ? 'ادمین' : 'کاربر'}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${
                        u.isActive
                          ? 'bg-green-500/15 text-green-400 border border-green-500/20'
                          : 'bg-red-500/15 text-red-400 border border-red-500/20'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${u.isActive ? 'bg-green-400' : 'bg-red-400'}`} />
                        {u.isActive ? 'فعال' : 'غیرفعال'}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="text-xs text-[var(--text-secondary)]">
                        <span>{u._count.sentMessages.toLocaleString('fa-IR')} پیام</span>
                        <span className="mx-2 text-[var(--text-muted)]">·</span>
                        <span>{u._count.conversations.toLocaleString('fa-IR')} چت</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="text-xs text-[var(--text-muted)]">
                        {formatDistanceToNow(new Date(u.createdAt), { addSuffix: true, locale: fa })}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => toggleActive(u.id)}
                          title={u.isActive ? 'غیرفعال کردن' : 'فعال کردن'}
                          className={`p-1.5 rounded-lg transition-colors ${
                            u.isActive
                              ? 'text-red-400 hover:bg-red-500/15'
                              : 'text-green-400 hover:bg-green-500/15'
                          }`}
                        >
                          {u.isActive ? <UserX size={15} /> : <UserCheck size={15} />}
                        </button>
                        <button
                          onClick={() => changeRole(u.id, u.role === 'ADMIN' ? 'USER' : 'ADMIN')}
                          title="تغییر نقش"
                          className="p-1.5 text-amber-400 hover:bg-amber-500/15 rounded-lg transition-colors"
                        >
                          <Shield size={15} />
                        </button>
                        <button
                          onClick={() => resetPassword(u.id)}
                          title="ریست رمز"
                          className="p-1.5 text-blue-400 hover:bg-blue-500/15 rounded-lg transition-colors"
                        >
                          <Key size={15} />
                        </button>
                        <button
                          onClick={() => deleteUser(u.id, u.username)}
                          title="حذف کاربر"
                          className="p-1.5 text-red-500 hover:bg-red-500/15 rounded-lg transition-colors"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-[var(--border)] flex items-center justify-between">
            <span className="text-xs text-[var(--text-muted)]">
              صفحه {page.toLocaleString('fa-IR')} از {totalPages.toLocaleString('fa-IR')}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-1.5 text-[var(--text-secondary)] hover:text-white hover:bg-[var(--bg-hover)] rounded-lg transition-colors disabled:opacity-40"
              >
                <ChevronRight size={16} />
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="p-1.5 text-[var(--text-secondary)] hover:text-white hover:bg-[var(--bg-hover)] rounded-lg transition-colors disabled:opacity-40"
              >
                <ChevronLeft size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
