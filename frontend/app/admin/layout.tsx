'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard, Users, Ticket, ScrollText,
  LogOut, ChevronLeft, Shield,
} from 'lucide-react';

const navItems = [
  { href: '/admin', label: 'داشبورد', icon: LayoutDashboard },
  { href: '/admin/users', label: 'کاربران', icon: Users },
  { href: '/admin/invites', label: 'کدهای دعوت', icon: Ticket },
  { href: '/admin/logs', label: 'لاگ‌ها', icon: ScrollText },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const raw = localStorage.getItem('bridge_user');
    if (!raw) { router.replace('/auth/login'); return; }
    const user = JSON.parse(raw);
    if (user.role !== 'ADMIN') { router.replace('/chat'); return; }
    setChecked(true);
  }, [router]);

  const logout = () => {
    localStorage.clear();
    router.push('/auth/login');
  };

  if (!checked) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="text-gray-500 animate-pulse">در حال بررسی دسترسی...</div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-950 flex" dir="rtl">
      {/* ── Sidebar ── */}
      <aside className="w-60 bg-gray-900 border-l border-gray-800 flex flex-col fixed right-0 top-0 h-full z-40">
        {/* logo */}
        <div className="px-5 py-5 border-b border-gray-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-amber-500 rounded-lg flex items-center justify-center">
              <Shield size={16} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">پنل ادمین</p>
              <p className="text-xs text-gray-500">Bridge Chat</p>
            </div>
          </div>
        </div>

        {/* nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== '/admin' && pathname.startsWith(href));
            return (
              <Link key={href} href={href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-amber-500/15 text-amber-400 border border-amber-500/20'
                    : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'
                }`}>
                <Icon size={17} />
                {label}
                {active && <ChevronLeft size={14} className="mr-auto opacity-60" />}
              </Link>
            );
          })}
        </nav>

        {/* footer */}
        <div className="px-3 py-4 border-t border-gray-800">
          <Link href="/chat"
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-gray-400 hover:bg-gray-800 hover:text-gray-200 transition-all mb-1">
            <ChevronLeft size={17} />
            بازگشت به چت
          </Link>
          <button onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-gray-400 hover:bg-red-500/10 hover:text-red-400 transition-all">
            <LogOut size={17} />
            خروج
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <main className="flex-1 mr-60 min-h-screen overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
