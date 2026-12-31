'use client';

import {
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Moon,
  ScrollText,
  Settings,
  Sun,
  Ticket,
  Users,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { num } from '@/lib/format';
import { applyTheme, getTheme, isDark, setTheme } from '@/lib/theme';
import { useChat } from './chat/ChatProvider';
import { LogoMark } from './Logo';
import { useSession } from './SessionProvider';
import { ConfirmModal, type Confirmation } from './ui';

interface Item {
  href: string;
  label: string;
  icon: LucideIcon;
  active: (path: string) => boolean;
  admin?: boolean;
  desktopOnly?: boolean;
}

const items: Item[] = [
  { href: '/chat', label: 'گفت‌وگوها', icon: MessageCircle, active: (p) => p.startsWith('/chat') && p !== '/chat/settings' },
  { href: '/chat/settings', label: 'تنظیمات', icon: Settings, active: (p) => p === '/chat/settings' },
  { href: '/admin', label: 'داشبورد', icon: LayoutDashboard, active: (p) => p === '/admin', admin: true },
  { href: '/admin/users', label: 'کاربران', icon: Users, active: (p) => p.startsWith('/admin/users'), admin: true },
  { href: '/admin/invites', label: 'کدهای دعوت', icon: Ticket, active: (p) => p === '/admin/invites', admin: true },
  { href: '/admin/logs', label: 'لاگ‌ها', icon: ScrollText, active: (p) => p === '/admin/logs', admin: true, desktopOnly: true },
];

const useDark = () => {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => {
      applyTheme(getTheme());
      setDark(isDark(getTheme()));
    };
    sync();
    media.addEventListener('change', sync);
    window.addEventListener('gozar:theme', sync);
    return () => {
      media.removeEventListener('change', sync);
      window.removeEventListener('gozar:theme', sync);
    };
  }, []);
  return dark;
};

function NavLink({ item, path, unread, mobile }: { item: Item; path: string; unread: number; mobile?: boolean }) {
  const active = item.active(path);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      title={item.label}
      aria-label={unread > 0 ? `${item.label}، ${num(unread)} پیام خوانده‌نشده` : item.label}
      aria-current={active ? 'page' : undefined}
      className={`relative grid h-[52px] w-[52px] place-items-center rounded-[18px] transition ${mobile ? 'h-12 w-[52px]' : ''} ${
        active ? 'bg-coral text-coral-ink' : 'text-[#c3dad9] hover:bg-white/10 hover:text-white'
      }`}
    >
      <Icon size={22} strokeWidth={1.9} />
      {unread > 0 && !active && (
        <span className="absolute -left-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-amber px-1 text-[11px] font-bold text-[#08282f]">
          {num(Math.min(unread, 99))}
        </span>
      )}
    </Link>
  );
}

export function Rail() {
  const path = usePathname();
  const { me, logout } = useSession();
  const { totalUnread } = useChat();
  const dark = useDark();
  const [ask, setAsk] = useState<Confirmation | null>(null);
  const button = 'grid h-[52px] w-[52px] place-items-center rounded-[18px] text-[#c3dad9] transition hover:bg-white/10 hover:text-white';

  return (
    <nav aria-label="بخش‌ها" className="hidden w-[84px] shrink-0 flex-col items-center py-5 md:flex">
      <Link href="/" aria-label="صفحه‌ی اصلی گذر" className="mb-6 rounded-[15px]">
        <LogoMark className="h-[50px] w-[50px]" />
      </Link>
      <div className="flex flex-col gap-2">
        {items
          .filter((i) => !i.admin || me.role === 'ADMIN')
          .map((item) => (
            <NavLink key={item.href} item={item} path={path} unread={item.href === '/chat' ? totalUnread : 0} />
          ))}
      </div>
      <div className="mt-auto flex flex-col gap-2">
        <button className={button} onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label={dark ? 'حالت روشن' : 'حالت تیره'} title={dark ? 'حالت روشن' : 'حالت تیره'}>
          {dark ? <Sun size={22} strokeWidth={1.9} /> : <Moon size={22} strokeWidth={1.9} />}
        </button>
        <button
          className={button}
          aria-label="خروج"
          title="خروج"
          onClick={() =>
            setAsk({ title: 'خروج از حساب', body: 'برای ورود دوباره به رمز عبور نیاز دارید.', action: 'خروج', run: logout })
          }
        >
          <LogOut size={22} strokeWidth={1.9} />
        </button>
      </div>
      {ask && <ConfirmModal ask={ask} onClose={() => setAsk(null)} />}
    </nav>
  );
}

export function BottomNav() {
  const path = usePathname();
  const { me } = useSession();
  const { totalUnread } = useChat();
  if (/^\/chat\/\d+/.test(path)) return null;
  return (
    <nav aria-label="بخش‌ها" className="pb-safe shrink-0 bg-canvas md:hidden">
      <div className="flex justify-around px-3 py-1.5">
        {items
          .filter((i) => !i.desktopOnly && (!i.admin || me.role === 'ADMIN'))
          .map((item) => (
            <NavLink key={item.href} item={item} path={path} unread={item.href === '/chat' ? totalUnread : 0} mobile />
          ))}
      </div>
    </nav>
  );
}
