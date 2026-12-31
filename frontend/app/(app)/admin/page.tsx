'use client';

import { Plus, Server } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import DailyChart from '@/components/admin/DailyChart';
import LogList from '@/components/admin/LogList';
import { Empty, LoadError, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { num } from '@/lib/format';
import type { Service, Stats } from '@/lib/types';

const roles: Record<Service['name'], string> = {
  nginx: 'ورودی وب',
  frontend: 'رابط کاربری',
  backend: 'API و سوکت',
  postgres: 'پایگاه داده',
};
const states: Record<Service['state'], { label: string; dot: string; text: string }> = {
  up: { label: 'سالم', dot: 'bg-[#1c9c72]', text: 'text-good' },
  down: { label: 'قطع', dot: 'bg-coral', text: 'text-accent' },
  unknown: { label: 'بررسی نمی‌شود', dot: 'bg-muted', text: 'text-muted' },
};

function Tile({ label, value, note, className }: { label: string; value: number; note: string; className: string }) {
  return (
    <div className={`rounded-card p-5 sm:p-6 ${className}`}>
      <p className="text-sm opacity-85 sm:text-[15px]">{label}</p>
      <p className="my-1.5 font-display text-[40px] leading-tight sm:my-2 sm:text-[46px]">{num(value)}</p>
      <p className="text-sm opacity-85">{note}</p>
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    api.admin
      .stats()
      .then(setStats)
      .catch((e: Error) => setError(e.message));
    api.admin
      .services()
      .then((r) => setServices(r.services))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(() => !document.hidden && load(), 30000);
    return () => clearInterval(timer);
  }, [load]);

  return (
    <div className="page">
      <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-title">داشبورد</h1>
          <p className="mt-1.5 text-muted">نمای کلی سامانه در دو هفته‌ی گذشته</p>
        </div>
        <Link href="/admin/invites" className="btn btn-primary">
          <Plus size={19} />
          کد دعوت تازه
        </Link>
      </header>

      {error && !stats ? (
        <LoadError message={error} onRetry={load} />
      ) : !stats ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" role="status" aria-label="در حال بارگذاری">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[152px] rounded-card" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <Tile label="کاربران فعال" value={stats.users.active} note={`از ${num(stats.users.total)} کاربر، ${num(stats.users.online)} آنلاین`} className="bg-coral text-coral-ink" />
            <Tile label="پیام‌ها در دو هفته" value={stats.messages.twoWeeks} note={`${num(stats.messages.week)} پیام این هفته`} className="bg-teal text-white" />
            <Tile label="گروه‌ها" value={stats.conversations.groups} note={`${num(stats.conversations.directs)} چت خصوصی`} className="bg-field" />
            <Tile label="کدهای دعوت فعال" value={stats.invites.active} note={`${num(stats.invites.seats)} جای خالی`} className="bg-field" />
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,63fr)_minmax(0,37fr)]">
            <section className="card">
              <h2 className="text-[19px] font-bold">پیام‌های هر روز</h2>
              <DailyChart days={stats.messages.days} />
            </section>
            <section className="card">
              <h2 className="mb-2 text-[19px] font-bold">وضعیت سرویس‌ها</h2>
              <ul className="divide-y divide-line">
                {services.map((s) => (
                  <li key={s.name} className="flex items-center gap-3.5 py-3">
                    <span className="grid h-[42px] w-[42px] place-items-center rounded-2xl bg-field">
                      <Server size={19} />
                    </span>
                    <div className="flex-1">
                      <p className="font-bold">{s.name}</p>
                      <p className="text-sm text-muted">{roles[s.name]}</p>
                    </div>
                    <p className={`flex items-center gap-2 text-sm font-bold ${states[s.state].text}`}>
                      {s.ms !== null && <span className="font-normal text-muted">{num(s.ms)} م‌ث</span>}
                      <span className={`h-2.5 w-2.5 rounded-full ${states[s.state].dot}`} />
                      {states[s.state].label}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="card mt-4">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-[19px] font-bold">آخرین فعالیت‌ها</h2>
              <Link href="/admin/logs" className="text-sm font-bold text-accent">
                همه‌ی لاگ‌ها
              </Link>
            </div>
            {stats.logs.length > 0 ? <LogList logs={stats.logs} /> : <Empty>هنوز رویدادی ثبت نشده است.</Empty>}
          </section>
        </>
      )}
    </div>
  );
}
