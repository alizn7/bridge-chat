'use client';

import { useCallback, useEffect, useState } from 'react';
import LogList from '@/components/admin/LogList';
import { Empty, LoadError, Pager, Segments, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { logGroups } from '@/lib/logs';
import type { LogEntry } from '@/lib/types';

export default function LogsPage() {
  const [group, setGroup] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ logs: LogEntry[]; totalPages: number } | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    let stale = false;
    setError('');
    api.admin
      .logs(page, group)
      .then((r) => !stale && setData(r))
      .catch((e: Error) => !stale && setError(e.message));
    return () => {
      stale = true;
    };
  }, [page, group]);
  useEffect(load, [load]);

  return (
    <div className="page">
      <h1 className="page-title">لاگ‌های سامانه</h1>
      <p className="mb-7 mt-1.5 text-muted">هر ورود، دعوت و تغییر نقش ثبت می‌شود. متن پیام‌ها ثبت نمی‌شود.</p>
      <Segments
        label="نوع رویداد"
        value={group}
        options={logGroups}
        onChange={(v) => {
          setGroup(v);
          setPage(1);
        }}
      />
      <section className="card mt-4 !py-2">
        {error ? (
          <LoadError message={error} onRetry={load} />
        ) : !data ? (
          <div className="space-y-4 py-4" role="status" aria-label="در حال بارگذاری">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-11 rounded-2xl" />
            ))}
          </div>
        ) : data.logs.length === 0 ? (
          <Empty>رویدادی از این نوع ثبت نشده است.</Empty>
        ) : (
          <LogList logs={data.logs} showIp />
        )}
      </section>
      <Pager page={page} totalPages={data?.totalPages ?? 1} onChange={setPage} />
    </div>
  );
}
