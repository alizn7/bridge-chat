'use client';

import { useEffect, useState, useCallback } from 'react';
import { adminApi } from '@/lib/admin-api';
import { Plus, Copy, Trash2, ToggleLeft, ToggleRight, RefreshCw, Check } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { faIR as fa } from 'date-fns/locale';

interface InviteCode {
  id: number;
  code: string;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
  creator: { username: string };
}

export default function InvitesPage() {
  const [invites, setInvites]     = useState<InviteCode[]>([]);
  const [loading, setLoading]     = useState(true);
  const [creating, setCreating]   = useState(false);
  const [maxUses, setMaxUses]     = useState(5);
  const [copiedId, setCopiedId]   = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getInviteCodes();
      setInvites(res.invites);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const create = async () => {
    setCreating(true);
    try {
      await adminApi.createInviteCode(maxUses);
      load();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'خطا در ایجاد کد');
    } finally { setCreating(false); }
  };

  const toggle = async (id: number) => {
    try { await adminApi.toggleInviteCode(id); load(); }
    catch (e: unknown) { alert(e instanceof Error ? e.message : 'خطا'); }
  };

  const remove = async (id: number, code: string) => {
    if (!confirm(`حذف کد ${code}؟`)) return;
    try { await adminApi.deleteInviteCode(id); load(); }
    catch (e: unknown) { alert(e instanceof Error ? e.message : 'خطا'); }
  };

  const copy = (id: number, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">کدهای دعوت</h1>
          <p className="text-[var(--text-muted)] text-sm mt-1">
            مدیریت کدهای دعوت برای ثبت‌نام کاربران جدید
          </p>
        </div>
        <button onClick={load} className="p-2 text-[var(--text-secondary)] hover:text-white hover:bg-[var(--bg-hover)] rounded-xl transition-colors">
          <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Create new */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-5 mb-6">
        <h2 className="text-sm font-semibold text-white mb-4">ایجاد کد جدید</h2>
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="text-xs text-[var(--text-muted)] block mb-1.5">حداکثر استفاده</label>
            <select
              value={maxUses}
              onChange={(e) => setMaxUses(Number(e.target.value))}
              className="bg-[var(--bg-elevated)] border border-[var(--border)] rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-[var(--accent)] cursor-pointer"
            >
              {[1, 2, 3, 5, 10, 20, 50, 100].map(n => (
                <option key={n} value={n}>{n.toLocaleString('fa-IR')} نفر</option>
              ))}
            </select>
          </div>
          <button
            onClick={create}
            disabled={creating}
            className="flex items-center gap-2 px-4 py-2.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-xl text-sm font-semibold transition-all disabled:opacity-50 active:scale-95"
          >
            <Plus size={16} />
            {creating ? 'در حال ایجاد...' : 'ایجاد کد دعوت'}
          </button>
        </div>
      </div>

      {/* Invites list */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-[var(--text-muted)] text-sm animate-pulse">در حال بارگذاری...</div>
        ) : invites.length === 0 ? (
          <div className="p-12 text-center text-[var(--text-muted)] text-sm">
            هنوز کد دعوتی ایجاد نشده
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]/50">
            {invites.map((inv) => {
              const usagePercent = inv.maxUses > 0 ? (inv.usedCount / inv.maxUses) * 100 : 0;
              const isFull = inv.usedCount >= inv.maxUses;
              return (
                <div key={inv.id} className={`flex items-center gap-4 px-5 py-4 hover:bg-[var(--bg-hover)] transition-colors ${!inv.isActive ? 'opacity-60' : ''}`}>
                  {/* Code */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <code className="font-mono text-sm font-bold text-[var(--accent)] bg-[var(--bg-elevated)] px-2.5 py-1 rounded-lg border border-[var(--border)]">
                        {inv.code}
                      </code>
                      {!inv.isActive && (
                        <span className="text-xs bg-red-500/15 text-red-400 border border-red-500/20 px-2 py-0.5 rounded-full font-semibold">
                          غیرفعال
                        </span>
                      )}
                      {isFull && inv.isActive && (
                        <span className="text-xs bg-orange-500/15 text-orange-400 border border-orange-500/20 px-2 py-0.5 rounded-full font-semibold">
                          پر شده
                        </span>
                      )}
                    </div>
                    {/* Usage bar */}
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-[var(--bg-elevated)] rounded-full overflow-hidden max-w-32">
                        <div
                          className={`h-full rounded-full transition-all ${isFull ? 'bg-red-500' : 'bg-[var(--accent)]'}`}
                          style={{ width: `${Math.min(usagePercent, 100)}%` }}
                        />
                      </div>
                      <span className="text-xs text-[var(--text-muted)]">
                        {inv.usedCount.toLocaleString('fa-IR')} / {inv.maxUses.toLocaleString('fa-IR')}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">·</span>
                      <span className="text-xs text-[var(--text-muted)]">@{inv.creator?.username}</span>
                      <span className="text-xs text-[var(--text-muted)]">·</span>
                      <span className="text-xs text-[var(--text-muted)]">
                        {formatDistanceToNow(new Date(inv.createdAt), { addSuffix: true, locale: fa })}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => copy(inv.id, inv.code)}
                      title="کپی کد"
                      className="p-1.5 text-[var(--text-secondary)] hover:text-white hover:bg-[var(--bg-active)] rounded-lg transition-colors"
                    >
                      {copiedId === inv.id ? <Check size={15} className="text-green-400" /> : <Copy size={15} />}
                    </button>
                    <button
                      onClick={() => toggle(inv.id)}
                      title={inv.isActive ? 'غیرفعال کردن' : 'فعال کردن'}
                      className={`p-1.5 rounded-lg transition-colors ${inv.isActive ? 'text-green-400 hover:bg-green-500/15' : 'text-[var(--text-muted)] hover:bg-[var(--bg-active)]'}`}
                    >
                      {inv.isActive ? <ToggleRight size={15} /> : <ToggleLeft size={15} />}
                    </button>
                    <button
                      onClick={() => remove(inv.id, inv.code)}
                      title="حذف"
                      className="p-1.5 text-red-500 hover:bg-red-500/15 rounded-lg transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
