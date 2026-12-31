'use client';

import { useEffect, useState } from 'react';
import { adminApi, AdminStats } from '@/lib/admin-api';
import {
  Users, MessageSquare, UserCheck, UserX,
  Ticket, TrendingUp, Group, MessagesSquare,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { faIR as fa } from 'date-fns/locale';

const LOG_ACTION_LABELS: Record<string, { label: string; color: string }> = {
  LOGIN:         { label: 'ورود',           color: 'text-green-400' },
  LOGIN_FAILED:  { label: 'ورود ناموفق',    color: 'text-red-400' },
  REGISTER:      { label: 'ثبت‌نام',         color: 'text-blue-400' },
  MSG_SENT:      { label: 'پیام',            color: 'text-gray-400' },
  INVITE_USED:   { label: 'استفاده دعوت',   color: 'text-purple-400' },
  USER_DELETED:  { label: 'حذف کاربر',      color: 'text-red-500' },
  ROLE_CHANGED:  { label: 'تغییر نقش',      color: 'text-amber-400' },
  GROUP_CREATED: { label: 'گروه جدید',       color: 'text-teal-400' },
};

interface StatCardProps {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  color: string;
  sub?: string;
}

function StatCard({ label, value, icon, color, sub }: StatCardProps) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex items-start gap-4 hover:border-gray-700 transition-colors">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
        {icon}
      </div>
      <div>
        <p className="text-2xl font-bold text-white tabular-nums">{value.toLocaleString('fa-IR')}</p>
        <p className="text-sm text-gray-400 mt-0.5">{label}</p>
        {sub && <p className="text-xs text-gray-600 mt-1">{sub}</p>}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.getStats()
      .then(setStats)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="p-8 flex items-center justify-center min-h-64">
      <div className="text-gray-500 animate-pulse text-sm">در حال بارگذاری آمار...</div>
    </div>
  );

  if (!stats) return null;

  return (
    <div className="p-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">داشبورد</h1>
        <p className="text-gray-500 text-sm mt-1">نمای کلی سیستم</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="کل کاربران" value={stats.totalUsers}
          icon={<Users size={20} className="text-blue-400" />}
          color="bg-blue-500/10"
          sub={`${stats.newUsers} نفر این هفته`} />
        <StatCard label="کاربران فعال" value={stats.activeUsers}
          icon={<UserCheck size={20} className="text-green-400" />}
          color="bg-green-500/10" />
        <StatCard label="کاربران غیرفعال" value={stats.inactiveUsers}
          icon={<UserX size={20} className="text-red-400" />}
          color="bg-red-500/10" />
        <StatCard label="کل پیام‌ها" value={stats.totalMessages}
          icon={<MessageSquare size={20} className="text-purple-400" />}
          color="bg-purple-500/10"
          sub={`${stats.recentMessages} پیام این هفته`} />
        <StatCard label="چت خصوصی" value={stats.totalConversations}
          icon={<MessagesSquare size={20} className="text-teal-400" />}
          color="bg-teal-500/10" />
        <StatCard label="گروه‌ها" value={stats.totalGroups}
          icon={<Group size={20} className="text-amber-400" />}
          color="bg-amber-500/10" />
        <StatCard label="کدهای دعوت" value={stats.totalInvites}
          icon={<Ticket size={20} className="text-pink-400" />}
          color="bg-pink-500/10" />
        <StatCard label="استفاده از دعوت" value={stats.usedInviteCount}
          icon={<TrendingUp size={20} className="text-orange-400" />}
          color="bg-orange-500/10" />
      </div>

      {/* Recent logs */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-800 flex items-center justify-between">
          <h2 className="font-semibold text-white text-sm">آخرین فعالیت‌ها</h2>
          <a href="/admin/logs" className="text-xs text-gray-500 hover:text-amber-400 transition-colors">
            مشاهده همه ←
          </a>
        </div>
        <div className="divide-y divide-gray-800/60">
          {stats.recentLogs.map((log) => {
            const meta = LOG_ACTION_LABELS[log.action] || { label: log.action, color: 'text-gray-400' };
            return (
              <div key={log.id} className="flex items-center gap-4 px-6 py-3.5 hover:bg-gray-800/40 transition-colors">
                <div className={`text-xs font-semibold w-28 flex-shrink-0 ${meta.color}`}>
                  {meta.label}
                </div>
                <div className="flex-1 text-sm text-gray-300">
                  {log.user?.username ? (
                    <span className="text-white font-medium">@{log.user.username}</span>
                  ) : (
                    <span className="text-gray-600">ناشناس</span>
                  )}
                </div>
                <div className="text-xs text-gray-600 font-mono flex-shrink-0">{log.ip}</div>
                <div className="text-xs text-gray-600 flex-shrink-0">
                  {formatDistanceToNow(new Date(log.createdAt), { addSuffix: true, locale: fa })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
