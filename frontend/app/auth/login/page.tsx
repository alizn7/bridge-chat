'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { reconnectSocket } from '@/lib/socket';

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ username: '', password: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await api.login(form) as { token: string; user: { id: number; username: string; role: string } };
      localStorage.setItem('bridge_token', res.token);
      localStorage.setItem('bridge_user', JSON.stringify({ ...res.user, userId: res.user.id }));
      reconnectSocket();
      toast.success('خوش آمدید!');
      router.push('/chat');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'خطا در ورود');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-950 px-4">
      <div className="w-full max-w-md">
        {/* لوگو */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-2xl mb-4">
            <span className="text-3xl">🌉</span>
          </div>
          <h1 className="text-3xl font-bold text-white">پل</h1>
          <p className="text-gray-400 mt-1">سامانه ارتباطی امن</p>
        </div>

        <div className="bg-gray-900 rounded-2xl p-8 border border-gray-800 shadow-2xl">
          <h2 className="text-xl font-bold text-white mb-6">ورود به حساب</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">نام کاربری</label>
              <input
                type="text"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="username"
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
                required
                autoComplete="username"
                dir="ltr"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-1">رمز عبور</label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
                required
                autoComplete="current-password"
                dir="ltr"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white font-bold py-3 rounded-xl transition-colors mt-2"
            >
              {loading ? 'در حال ورود...' : 'ورود'}
            </button>
          </form>

          <p className="text-center text-gray-500 text-sm mt-6">
            حساب ندارید؟{' '}
            <Link href="/auth/register" className="text-blue-400 hover:text-blue-300">
              ثبت‌نام
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
