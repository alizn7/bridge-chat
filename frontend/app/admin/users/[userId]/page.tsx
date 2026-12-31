'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowRight, MessageSquare, MessagesSquare, Calendar, Shield, Activity } from 'lucide-react';
import { adminApi, UserDetail } from '@/lib/admin-api';
import { formatDistanceToNow } from 'date-fns';
import { faIR as fa } from 'date-fns/locale';

const LOG_COLORS: Record<string, string> = {
  LOGIN: 'bg-green-500/10 text-green-400 border-green-500/20',
  LOGIN_FAILED: 'bg-red-500/10 text-red-400 border-red-500/20',
  REGISTER: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  MSG_SENT: 'bg-gray-700 text-gray-400 border-gray-600',
  USER_SEARCH: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  GROUP_JOINED: 'bg-teal-500/10 text-teal-400 border-teal-500/20',
  GROUP_CREATED: 'bg-teal-500/10 text-teal-400 border-teal-500/20',
};

export default function UserDetailPage() {
  const params = useParams();
  const router = useRouter();
  const userId = parseInt(params.userId as string);
  const [data, setData] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.getUserDetail(userId)
      .then(setData)
      .catch(() => toast.error('کاربر پیدا نشد'))
      .finally(() => setLoading(false));
  }, [userId]);

  if (loading) return (
    <div className="p-8 flex items-center justify-center min-h-64">
      <div className="text-gray-500 animate-pulse text-sm">در حال بارگذاری...</div>
    </div>
  );

  if (!data) return null;
  const { user, recentLogs } = data;

  return (
    <div className="p-8 max-w-4xl">
      <div className="flex items-center gap-3 mb-8">
        <button onClick={() => router.back()}
          className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-xl transition-colors">
          <ArrowRight size={18} />
        </button>
        <div>
          <h1 className="text-xl font-bold text-white">جزئیات کاربر</h1>
          <p className="text-gray-500 text-sm">@{user.username}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {/* Profile card */}
        <div className="md:col-span-1 bg-gray-900 border border-gray-800 rounded-2xl p-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center text-2xl font-bold text-white mx-auto mb-4">
            {user.username[0].toUpperCase()}
          </div>
          <p className="font-bold text-white text-lg">{user.displayName || user.username}</p>
          <p className="text-gray-500 text-sm mb-3">@{user.username}</p>
          <div className="flex justify-center gap-2 flex-wrap">
            <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
              user.role === 'ADMIN' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' : 'bg-gray-800 text-gray-400 border-gray-700'
            }`}>{user.role}</span>
            <span className={`text-xs font-bold px-2.5 py-1 rounded-full border flex items-center gap-1 ${
              user.isActive ? 'bg-green-500/10 text-green-400 border-green-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20'
            }`}>
              <div className={`w-1.5 h-1.5 rounded-full ${user.isActive ? 'bg-green-400' : 'bg-red-400'}`} />
              {user.isActive ? 'فعال' : 'غیرفعال'}
            </span>
          </div>
        </div>

        {/* Stats */}
        <div className="md:col-span-2 grid grid-cols-2 gap-4">
          {[
            { label: 'پیام ارسالی', value: user._count.sentMessages, icon: <MessageSquare size={18} className="text-purple-400" />, color: 'bg-purple-500/10' },
            { label: 'مکالمات', value: user._count.conversations, icon: <MessagesSquare size={18} className="text-blue-400" />, color: 'bg-blue-500/10' },
            { label: 'قابل جستجو', value: user.allowSearch ? 'بله' : 'خیر', icon: <Shield size={18} className="text-teal-400" />, color: 'bg-teal-500/10' },
            { label: 'تاریخ ثبت‌نام', value: new Date(user.createdAt).toLocaleDateString('fa-IR'), icon: <Calendar size={18} className="text-amber-400" />, color: 'bg-amber-500/10' },
          ].map(({ label, value, icon, color }) => (
            <div key={label} className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>{icon}</div>
              <div>
                <p className="text-lg font-bold text-white tabular-nums">{typeof value === 'number' ? value.toLocaleString('fa-IR') : value}</p>
                <p className="text-xs text-gray-500">{label}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Logs */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-800 flex items-center gap-2">
          <Activity size={16} className="text-gray-500" />
          <h2 className="font-semibold text-white text-sm">آخرین فعالیت‌ها</h2>
        </div>
        <div className="divide-y divide-gray-800/60">
          {recentLogs.length === 0 ? (
            <div className="text-center py-8 text-gray-600 text-sm">هیچ فعالیتی ثبت نشده</div>
          ) : recentLogs.map(log => (
            <div key={log.id} className="flex items-center gap-4 px-6 py-3.5">
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border flex-shrink-0 ${LOG_COLORS[log.action] || 'bg-gray-800 text-gray-400 border-gray-700'}`}>
                {log.action}
              </span>
              <div className="text-xs text-gray-600 font-mono flex-shrink-0">{log.ip}</div>
              {log.meta && (
                <div className="text-xs text-gray-600 flex-1 truncate font-mono">{log.meta}</div>
              )}
              <div className="text-xs text-gray-600 flex-shrink-0 mr-auto">
                {formatDistanceToNow(new Date(log.createdAt), { addSuffix: true, locale: fa })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
