'use client';

import { Ban, Copy, Minus, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { reportError } from '@/components/chat/ChatProvider';
import Ticket, { stubButton } from '@/components/Ticket';
import { ConfirmModal, Empty, LoadError, Pager, Skeleton, copyWithToast, type Confirmation } from '@/components/ui';
import { api } from '@/lib/api';
import { num } from '@/lib/format';
import type { InviteCode } from '@/lib/types';

const MAX_USES = 1000;

export default function InvitesPage() {
  const [seats, setSeats] = useState(5);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ invites: InviteCode[]; totalPages: number } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<Confirmation | null>(null);

  const load = useCallback(() => {
    setError('');
    return api.admin
      .invites(page)
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, [page]);
  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setBusy(true);
    try {
      const { invite } = await api.admin.createInvite(seats);
      setPage(1);
      await load();
      toast.success(`کد ${invite.code} آماده است`);
    } catch (e) {
      reportError(e);
    } finally {
      setBusy(false);
    }
  };
  const step = (by: number) => setSeats((n) => Math.min(MAX_USES, Math.max(1, n + by)));

  return (
    <div className="page">
      <h1 className="page-title">کدهای دعوت</h1>
      <p className="mb-7 mt-1.5 text-muted">هر کد برای تعداد مشخصی ثبت‌نام کار می‌کند.</p>

      <div className="mb-5 flex flex-wrap items-center gap-4 rounded-card bg-[#0d3d47] p-5 text-white dark:bg-field sm:px-6">
        <label htmlFor="seats" className="flex-1 whitespace-nowrap text-[17px] font-bold sm:text-[19px]">
          کد تازه برای چند نفر باشد؟
        </label>
        <div className="flex h-[52px] items-center rounded-full bg-white/10 p-1">
          <button className="grid h-11 w-11 place-items-center rounded-full bg-white/15 hover:bg-white/25" onClick={() => step(1)} aria-label="یکی بیشتر">
            <Plus size={17} />
          </button>
          <input
            id="seats"
            inputMode="numeric"
            value={num(seats).replace(/٬/g, '')}
            onChange={(e) => {
              const value = Number(e.target.value.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/\D/g, ''));
              setSeats(Math.min(MAX_USES, Math.max(1, value || 1)));
            }}
            className="w-14 bg-transparent text-center text-lg font-bold outline-none"
          />
          <button className="grid h-11 w-11 place-items-center rounded-full bg-white/15 hover:bg-white/25" onClick={() => step(-1)} aria-label="یکی کمتر">
            <Minus size={17} />
          </button>
        </div>
        <button className="btn btn-primary" onClick={create} disabled={busy}>
          <Plus size={19} />
          ایجاد کد
        </button>
      </div>

      {error ? (
        <LoadError message={error} onRetry={load} />
      ) : !data ? (
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3" role="status" aria-label="در حال بارگذاری">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40 rounded-[20px]" />
          ))}
        </div>
      ) : data.invites.length === 0 ? (
        <Empty>هنوز کدی نساخته‌اید.</Empty>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {data.invites.map((i) => {
            const full = i.usedCount >= i.maxUses;
            const usable = i.isActive && !full;
            return (
              <li key={i.id}>
                <Ticket
                  dim={!usable}
                  stub={
                    <>
                      <button className={stubButton} disabled={!usable} aria-label={`کپی ${i.code}`} title="کپی" onClick={() => copyWithToast(i.code, 'کد دعوت کپی شد')}>
                        <Copy size={20} />
                      </button>
                      <button
                        className={stubButton}
                        aria-label={i.isActive ? `غیرفعال کردن ${i.code}` : `فعال کردن ${i.code}`}
                        title={i.isActive ? 'غیرفعال کردن' : 'فعال کردن'}
                        onClick={() => api.admin.toggleInvite(i.id).then(load).catch(reportError)}
                      >
                        {i.isActive ? <Ban size={20} /> : <RotateCcw size={20} />}
                      </button>
                      <button
                        className={stubButton}
                        aria-label={`حذف ${i.code}`}
                        title="حذف"
                        onClick={() =>
                          setAsk({
                            title: `حذف کد ${i.code}`,
                            body: 'کسی دیگر با این کد نمی‌تواند ثبت‌نام کند. حساب‌های ساخته‌شده می‌مانند.',
                            action: 'حذف کد',
                            run: async () => {
                              await api.admin.deleteInvite(i.id);
                              await load();
                            },
                          })
                        }
                      >
                        <Trash2 size={20} />
                      </button>
                    </>
                  }
                >
                  <p className="text-[13px] text-muted">{!i.isActive ? 'غیرفعال' : full ? 'پر شده' : 'فعال'}</p>
                  <p className="mt-1.5 text-start text-xl font-bold tracking-wide sm:text-[22px]">
                    <bdi dir="ltr" className="[overflow-wrap:anywhere]">
                      {i.code}
                    </bdi>
                  </p>
                  <div className="mb-2.5 mt-4 h-2 overflow-hidden rounded-full bg-line">
                    <div className="h-full rounded-full bg-lagoon" style={{ width: `${(i.usedCount / i.maxUses) * 100}%` }} />
                  </div>
                  <p className="flex justify-between gap-2 text-[13px] text-muted">
                    <span>
                      {num(i.usedCount)} از {num(i.maxUses)} نفر
                    </span>
                    {i.creator && <span className="truncate">{i.creator.displayName || i.creator.username}</span>}
                  </p>
                </Ticket>
              </li>
            );
          })}
        </ul>
      )}
      <Pager page={page} totalPages={data?.totalPages ?? 1} onChange={setPage} />
      {ask && <ConfirmModal ask={ask} onClose={() => setAsk(null)} />}
    </div>
  );
}
