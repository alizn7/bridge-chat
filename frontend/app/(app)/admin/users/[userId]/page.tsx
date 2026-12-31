'use client';

import { ArrowRight, KeyRound, Trash2 } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import LogList from '@/components/admin/LogList';
import { RoleTag, StateTag } from '@/components/admin/tags';
import { PasswordField } from '@/components/AuthFields';
import Avatar from '@/components/Avatar';
import { useSession } from '@/components/SessionProvider';
import { ConfirmModal, Empty, LoadError, Modal, type Confirmation } from '@/components/ui';
import { api } from '@/lib/api';
import { lastSeen, num, personName, shortDay } from '@/lib/format';
import type { AdminUser, LogEntry } from '@/lib/types';

function ResetModal({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.admin.resetPassword(user.id, password);
      toast.success('رمز تازه ثبت شد');
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
  };
  return (
    <Modal title={`رمز تازه برای ${personName(user)}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-5">
        <p className="leading-7 text-muted">از همه‌ی دستگاه‌ها خارج می‌شود و باید با این رمز وارد شود.</p>
        <PasswordField label="رمز تازه" required minLength={6} autoComplete="new-password" placeholder="حداقل ۶ نویسه" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && (
          <p role="alert" className="text-sm font-semibold text-accent">
            {error}
          </p>
        )}
        <button className="btn btn-primary w-full">ثبت رمز</button>
      </form>
    </Modal>
  );
}

export default function UserPage() {
  const id = Number(useParams().userId);
  const router = useRouter();
  const { me } = useSession();
  const [data, setData] = useState<{ user: AdminUser; logs: LogEntry[] } | null>(null);
  const [error, setError] = useState('');
  const [resetting, setResetting] = useState(false);
  const [ask, setAsk] = useState<Confirmation | null>(null);

  const load = useCallback(() => {
    setError('');
    api.admin
      .user(id)
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);

  const user = data?.user;
  return (
    <div className="page">
      <button className="btn btn-soft mb-6" onClick={() => router.push('/admin/users')}>
        <ArrowRight size={18} />
        همه‌ی کاربران
      </button>
      {error && <LoadError message={error} onRetry={load} />}
      {user && data && (
        <>
          <div className="flex flex-wrap items-center gap-5">
            <Avatar avatar={user.avatar} name={personName(user)} seed={user.id} online={user.online} className="h-24 w-24" />
            <div className="min-w-0 flex-1">
              <h1 className="page-title">{personName(user)}</h1>
              <p className="text-start text-muted">
                <bdi dir="ltr">@{user.username}</bdi>
              </p>
              <div className="mt-2 flex gap-2">
                <RoleTag role={user.role} />
                <StateTag active={user.isActive} />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-soft" onClick={() => setResetting(true)}>
                <KeyRound size={18} />
                رمز تازه
              </button>
              {user.role !== 'ADMIN' && user.id !== me.id && (
                <button
                  className="btn btn-danger"
                  onClick={() =>
                    setAsk({
                      title: `حذف حساب ${personName(user)}`,
                      body: 'حساب، پیام‌ها، فایل‌ها و گفت‌وگوهای خصوصی او برای همیشه پاک می‌شود. راه برگشتی نیست.',
                      action: 'حذف همیشگی',
                      run: async () => {
                        await api.admin.deleteUser(user.id);
                        toast.success('حساب حذف شد');
                        router.replace('/admin/users');
                      },
                    })
                  }
                >
                  <Trash2 size={18} />
                  حذف حساب
                </button>
              )}
            </div>
          </div>

          <dl className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ['پیام‌ها', num(user._count.sentMessages)],
              ['گفت‌وگوها', num(user._count.memberships)],
              ['عضویت', shortDay(user.createdAt)],
              ['حضور', user.online ? 'آنلاین' : lastSeen(user.lastSeenAt)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-[20px] bg-field p-4">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="mt-1 text-lg font-bold">{value}</dd>
              </div>
            ))}
          </dl>

          <section className="card mt-4">
            <h2 className="mb-1 text-[19px] font-bold">فعالیت‌های این کاربر</h2>
            {data.logs.length > 0 ? <LogList logs={data.logs} showIp /> : <Empty>هنوز رویدادی ثبت نشده است.</Empty>}
          </section>
          {resetting && <ResetModal user={user} onClose={() => setResetting(false)} />}
        </>
      )}
      {ask && <ConfirmModal ask={ask} onClose={() => setAsk(null)} />}
    </div>
  );
}
