'use client';

import { useEffect, useState, useCallback } from 'react';
import { toast } from 'sonner';
import { Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import { adminApi, LogItem } from '@/lib/admin-api';
import { formatDistanceToNow } from 'date-fns';
import { faIR as fa } from 'date-fns/locale';

const ALL_ACTIONS = [
  'LOGIN','LOGIN_FAILED','REGISTER','MSG_SENT',
  'INVITE_USED','INVITE_CREATED','INVITE_DELETED',
  'GROUP_CREATED','GROUP_JOINED','USER_SEARCH',
  'CONVERSATION_STARTED','USER_DELETED','ROLE_CHANGED',
  'USER_ACTIVATED','USER_DEACTIVATED','PASSWORD_RESET',
];

const ACTION_STYLE: Record<string, string> = {
  LOGIN: 'bg-green-500/10 text-green-400 border-green-500/20',
  LOGIN_FAILED: 'bg-red-500/10 text-red-400 border-red-500/20',
  REGISTER: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  MSG_SENT: 'bg-gray-700 text-gray-400 border-gray-600',
  USER_DELETED: 'bg-red-500/15 text-red-400 border-red-500/30',
  ROLE_CHANGED: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  USER_DEACTIVATED: 'bg-red-500/10 text-red-400 border-red-500/20',
  USER_ACTIVATED: 'bg-green-500/10 text-green-400 border-green-500/20',
  PASSWORD_RESET: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  GROUP_CREATED: 'bg-teal-500/10 text-teal-400 border-teal-500/20',
  GROUP_JOINED: 'bg-teal-500/10 text-teal-400 border-teal-500/20',
  INVITE_USED: 'bg-pink-500/10 text-pink-400 border-pink-500/20',
};

export default function AdminLogsPage() {
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getLogs(page, undefined, actionFilter || undefined);
      setLogs(res.logs);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch {
      toast.error('خطا در بارگذاری');
    } finally {
      setLoading(false);
    }
  }, [page, actionFilter]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="p-8 max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">لاگ‌های سیستم</h1>
          <p className="text-gray-500 text-sm mt-1">{total.toLocaleString('fa-IR')} رویداد</p>
        </div>
        <div className="flex items-center gap-2 bg-gray-900 border border-gray-800 rounded-xl px-3 py-2.5">
          <Filter size={14} className="text-gray-500 flex-shrink-0" />
          <select value={actionFilter} onChange={e => { setActionFilter(e.target.value); setPage(1); }}
            className="bg-transparent text-sm text-gray-300 outline-none">
            <option value="">همه رویدادها</option>
            {ALL_ACTIONS.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
        <div className="divide-y divide-gray-800/60">
          {loading ? (
            <div className="text-center py-12 text-gray-600 text-sm">در حال بارگذاری...</div>
          ) : logs.length === 0 ? (
            <div className="text-center py-12 text-gray-600 text-sm">رویدادی پیدا نشد</div>
          ) : logs.map(log => (
            <div key={log.id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-gray-800/30 transition-colors">
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border flex-shrink-0 w-44 text-center ${ACTION_STYLE[log.action] || 'bg-gray-800 text-gray-400 border-gray-700'}`}>
                {log.action}
              </span>
              <div className="flex-1 min-w-0">
                {log.user ? (
                  <a href={`/admin/users`} className="text-sm text-white font-medium hover:text-amber-400 transition-colors">
                    @{log.user.username}
                  </a>
                ) : (
                  <span className="text-sm text-gray-600">ناشناس</span>
                )}
                {log.meta && (
                  <p className="text-xs text-gray-600 font-mono mt-0.5 truncate">{log.meta}</p>
                )}
              </div>
              <div className="text-xs text-gray-600 font-mono flex-shrink-0">{log.ip}</div>
              <div className="text-xs text-gray-600 flex-shrink-0 text-left w-28">
                {formatDistanceToNow(new Date(log.createdAt), { addSuffix: true, locale: fa })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-gray-500">صفحه {page.toLocaleString('fa-IR')} از {totalPages.toLocaleString('fa-IR')}</p>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage(p => p - 1)}
              className="p-2 rounded-xl bg-gray-900 border border-gray-800 text-gray-400 hover:text-white disabled:opacity-30 transition-colors">
              <ChevronRight size={16} />
            </button>
            <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}
              className="p-2 rounded-xl bg-gray-900 border border-gray-800 text-gray-400 hover:text-white disabled:opacity-30 transition-colors">
              <ChevronLeft size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
