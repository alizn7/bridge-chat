'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowRight, Plus, Copy, Eye, EyeOff } from 'lucide-react';
import { api } from '@/lib/api';

interface InviteCode {
  id: number;
  code: string;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
}

export default function SettingsPage() {
  const router = useRouter();
  const [allowSearch, setAllowSearch] = useState(true);
  const [invites, setInvites] = useState<InviteCode[]>([]);
  const [loading, setLoading] = useState(false);

  const userStr = typeof window !== 'undefined' ? localStorage.getItem('bridge_user') : null;
  const user = userStr ? JSON.parse(userStr) : null;

  useEffect(() => {
    if (!user) { router.push('/auth/login'); return; }
    loadInvites();
  }, []);

  const loadInvites = async () => {
    try {
      const res = await api.getInviteCodes() as { invites: InviteCode[] };
      setInvites(res.invites);
    } catch {/* silent */}
  };

  const toggleSearch = async () => {
    try {
      const newVal = !allowSearch;
      await api.updateVisibility(newVal);
      setAllowSearch(newVal);
      toast.success(newVal ? 'قابل جستجو شدید' : 'از جستجو پنهان شدید');
    } catch {
      toast.error('خطا در تغییر');
    }
  };

  const createInvite = async () => {
    setLoading(true);
    try {
      await api.createInviteCode(5);
      await loadInvites();
      toast.success('کد دعوت جدید ساخته شد');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'خطا');
    } finally {
      setLoading(false);
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code).then(() => toast.success(`کد ${code} کپی شد`));
  };

  return (
    <div className="min-h-screen bg-gray-950 p-4">
      <div className="max-w-lg mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => router.push('/chat')}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg"
          >
            <ArrowRight size={20} />
          </button>
          <h1 className="text-xl font-bold text-white">تنظیمات</h1>
        </div>

        {/* Profile info */}
        <div className="bg-gray-900 rounded-2xl p-4 border border-gray-800 mb-4">
          <h2 className="text-gray-400 text-sm mb-3">اطلاعات حساب</h2>
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 bg-blue-600 rounded-full flex items-center justify-center text-2xl font-bold text-white">
              {user?.username?.[0]?.toUpperCase()}
            </div>
            <div>
              <p className="text-white font-semibold">{user?.username}</p>
              <p className="text-gray-500 text-sm">@{user?.username}</p>
              {user?.role === 'ADMIN' && (
                <span className="text-xs bg-yellow-600/20 text-yellow-400 px-2 py-0.5 rounded-full">ادمین</span>
              )}
            </div>
          </div>
        </div>

        {/* Privacy setting */}
        <div className="bg-gray-900 rounded-2xl p-4 border border-gray-800 mb-4">
          <h2 className="text-gray-400 text-sm mb-3">حریم خصوصی</h2>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white text-sm font-medium">قابل جستجو بودن</p>
              <p className="text-gray-500 text-xs mt-0.5">
                دیگران می‌توانند با username شما را پیدا کنند
              </p>
            </div>
            <button
              onClick={toggleSearch}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm transition-colors ${
                allowSearch
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800 text-gray-400'
              }`}
            >
              {allowSearch ? <Eye size={16} /> : <EyeOff size={16} />}
              {allowSearch ? 'فعال' : 'غیرفعال'}
            </button>
          </div>
        </div>

        {/* Invite codes */}
        <div className="bg-gray-900 rounded-2xl p-4 border border-gray-800">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-gray-400 text-sm">کدهای دعوت من</h2>
            <button
              onClick={createInvite}
              disabled={loading}
              className="flex items-center gap-1 text-sm text-blue-400 hover:text-blue-300 disabled:text-gray-600"
            >
              <Plus size={16} />
              کد جدید
            </button>
          </div>

          {invites.length === 0 ? (
            <p className="text-gray-600 text-sm text-center py-4">
              کد دعوتی ندارید
            </p>
          ) : (
            <div className="space-y-2">
              {invites.map((invite) => (
                <div
                  key={invite.id}
                  className="flex items-center justify-between bg-gray-800 rounded-xl px-3 py-2.5"
                >
                  <div>
                    <p className="font-mono text-white font-bold tracking-widest">{invite.code}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      استفاده شده: {invite.usedCount} از {invite.maxUses}
                    </p>
                  </div>
                  <button
                    onClick={() => copyCode(invite.code)}
                    className="p-2 text-gray-400 hover:text-white"
                  >
                    <Copy size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
