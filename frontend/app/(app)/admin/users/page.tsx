'use client';

import { Ban, RotateCcw, Shield, ShieldOff } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { RoleTag, StateTag } from '@/components/admin/tags';
import Avatar from '@/components/Avatar';
import { useSession } from '@/components/SessionProvider';
import { ConfirmModal, Empty, LoadError, Pager, Segments, Skeleton, type Confirmation } from '@/components/ui';
import { api } from '@/lib/api';
import { num, personName, shortDay } from '@/lib/format';
import type { AdminUser } from '@/lib/types';

export default function UsersPage() {
  const { me } = useSession();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ users: AdminUser[]; total: number; totalPages: number } | null>(null);
  const [error, setError] = useState('');
  const [ask, setAsk] = useState<Confirmation | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(() => {
    setError('');
    return api.admin
      .users(page, query, role)
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, [page, query, role]);
  useEffect(() => {
    void load();
  }, [load]);

  const actions = (u: AdminUser) => (
    <div className="flex gap-1">
      <button
        className="icon-btn"
        disabled={u.role === 'ADMIN'}
        aria-label={`${u.isActive ? 'غیرفعال' : 'فعال'} کردن ${personName(u)}`}
        title={u.role === 'ADMIN' ? 'حساب ادمین غیرفعال نمی‌شود' : u.isActive ? 'غیرفعال کردن' : 'فعال کردن'}
        onClick={() =>
          setAsk({
            title: `${u.isActive ? 'غیرفعال' : 'فعال'} کردن ${personName(u)}`,
            body: u.isActive ? 'همین الان از همه‌ی دستگاه‌ها خارج می‌شود و نمی‌تواند وارد شود.' : 'دوباره می‌تواند با رمز خودش وارد شود.',
            action: u.isActive ? 'غیرفعال کردن' : 'فعال کردن',
            run: async () => {
              await api.admin.toggleActive(u.id);
              await load();
            },
          })
        }
      >
        {u.isActive ? <Ban size={20} /> : <RotateCcw size={20} />}
      </button>
      <button
        className="icon-btn"
        disabled={u.id === me.id}
        aria-label={`تغییر نقش ${personName(u)}`}
        title={u.id === me.id ? 'نقش خودتان را نمی‌توانید عوض کنید' : u.role === 'ADMIN' ? 'تبدیل به کاربر' : 'تبدیل به ادمین'}
        onClick={() =>
          setAsk({
            title: `تغییر نقش ${personName(u)}`,
            body:
              u.role === 'ADMIN'
                ? 'دسترسی او به پنل ادمین برداشته می‌شود.'
                : 'به کاربران، کدهای دعوت و لاگ‌ها دسترسی پیدا می‌کند. پیام‌ها را نمی‌بیند.',
            action: u.role === 'ADMIN' ? 'تبدیل به کاربر' : 'تبدیل به ادمین',
            run: async () => {
              await api.admin.changeRole(u.id, u.role === 'ADMIN' ? 'USER' : 'ADMIN');
              await load();
            },
          })
        }
      >
        {u.role === 'ADMIN' ? <ShieldOff size={20} /> : <Shield size={20} />}
      </button>
    </div>
  );

  const person = (u: AdminUser) => (
    <Link href={`/admin/users/${u.id}`} className="flex min-w-0 items-center gap-3 rounded-2xl">
      <Avatar avatar={u.avatar} name={personName(u)} seed={u.id} online={u.online} className="h-10 w-10" />
      <span className="min-w-0">
        <span className="block truncate font-bold">{personName(u)}</span>
        <span className="block truncate text-start text-[13px] text-muted">
          <bdi dir="ltr">@{u.username}</bdi>
        </span>
      </span>
    </Link>
  );

  return (
    <div className="page">
      <h1 className="page-title">کاربران</h1>
      <p className="mb-7 mt-1.5 text-muted">{data ? `${num(data.total)} کاربر${query || role ? ' با این مشخصات' : ' ثبت‌نام کرده'}` : '\u00a0'}</p>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          className="input shrink-0 sm:flex-1"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="جست‌وجوی نام یا نام کاربری"
          aria-label="جست‌وجوی کاربر"
        />
        <Segments
          label="نقش"
          value={role}
          onChange={(v) => {
            setRole(v);
            setPage(1);
          }}
          options={[
            { value: '', label: 'همه' },
            { value: 'ADMIN', label: 'ادمین' },
            { value: 'USER', label: 'کاربر' },
          ]}
        />
      </div>

      <section className="card !py-3">
        {error ? (
          <LoadError message={error} onRetry={load} />
        ) : !data ? (
          <div className="space-y-4 py-3" role="status" aria-label="در حال بارگذاری">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-11 rounded-2xl" />
            ))}
          </div>
        ) : data.users.length === 0 ? (
          <Empty>کاربری با این مشخصات پیدا نشد.</Empty>
        ) : (
          <>
            <table className="hidden w-full text-start lg:table">
              <thead>
                <tr className="border-b-2 border-line text-sm text-muted">
                  {['کاربر', 'نقش', 'وضعیت', 'عضویت', 'پیام‌ها', 'عملیات'].map((h) => (
                    <th key={h} scope="col" className="px-3 pb-3 pt-2 text-start font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-3 py-3">{person(u)}</td>
                    <td className="px-3">
                      <RoleTag role={u.role} />
                    </td>
                    <td className="px-3">
                      <StateTag active={u.isActive} />
                    </td>
                    <td className="whitespace-nowrap px-3">{shortDay(u.createdAt)}</td>
                    <td className="px-3">{num(u._count.sentMessages)}</td>
                    <td className="px-1">{actions(u)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="divide-y divide-line lg:hidden">
              {data.users.map((u) => (
                <li key={u.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    {person(u)}
                    {actions(u)}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-muted">
                    <RoleTag role={u.role} />
                    <StateTag active={u.isActive} />
                    <span>{num(u._count.sentMessages)} پیام</span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <Pager page={page} totalPages={data?.totalPages ?? 1} onChange={setPage} />
      {ask && <ConfirmModal ask={ask} onClose={() => setAsk(null)} />}
    </div>
  );
}
