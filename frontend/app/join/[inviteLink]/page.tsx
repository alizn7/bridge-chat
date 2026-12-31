'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import Avatar from '@/components/Avatar';
import { LogoMark } from '@/components/Logo';
import SceneCard from '@/components/scene/SceneCard';
import { ApiError, api, clearToken, getToken, type GroupPreview } from '@/lib/api';
import { num, personName } from '@/lib/format';

export default function JoinPage() {
  const link = String(useParams().inviteLink);
  const router = useRouter();
  const [group, setGroup] = useState<GroupPreview | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const toLogin = useCallback(() => router.replace(`/auth/login?next=${encodeURIComponent(`/join/${link}`)}`), [router, link]);

  useEffect(() => {
    if (!getToken()) return toLogin();
    api
      .previewInvite(link)
      .then((r) => setGroup(r.group))
      .catch((e: ApiError) => {
        if (e.status === 401) {
          clearToken();
          toLogin();
        } else setError(e.message);
      });
  }, [link, toLogin]);

  const join = async () => {
    setBusy(true);
    try {
      const { conversation } = await api.joinGroup(link);
      router.replace(`/chat/${conversation.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <SceneCard>
      <div className="py-3 text-center">
        {error ? (
          <>
            <h1 className="font-display text-[30px]">پیوستن انجام نشد</h1>
            <p className="mb-7 mt-3 leading-8 text-muted" role="alert">
              {error}
            </p>
            <Link href="/chat" className="btn btn-primary h-[52px] w-full text-base">
              برگشت به چت‌ها
            </Link>
          </>
        ) : !group ? (
          <div role="status" className="py-14">
            <LogoMark className="mx-auto h-16 w-16 animate-pulse" />
            <span className="sr-only">در حال خواندن دعوت‌نامه</span>
          </div>
        ) : (
          <>
            <div className="flex justify-center">
              {group.people.map((p, i) => (
                <Avatar
                  key={p.id}
                  avatar={p.avatar}
                  name={personName(p)}
                  seed={p.id}
                  className={`h-[62px] w-[62px] rounded-full ring-4 ring-panel ${i > 0 ? '-ms-3' : ''}`}
                />
              ))}
            </div>
            <p className="mt-5 text-[15px] text-muted">
              {group.conversationId
                ? 'شما از قبل عضو این گروه هستید'
                : group.ownerName
                  ? `${group.ownerName} شما را دعوت کرده است به`
                  : 'شما دعوت شده‌اید به'}
            </p>
            <h1 className="mt-1.5 font-display text-[38px] leading-tight">{group.name}</h1>
            <p className="mt-2 text-[15px] text-muted">
              {num(group.memberCount)} عضو، {num(group.onlineCount)} نفر آنلاین
            </p>
            {group.conversationId ? (
              <Link href={`/chat/${group.conversationId}`} className="btn btn-primary mt-7 h-[52px] w-full text-base">
                باز کردن گروه
              </Link>
            ) : (
              <>
                <button className="btn btn-primary mt-7 h-[52px] w-full text-base" onClick={join} disabled={busy}>
                  {busy ? 'در حال پیوستن…' : 'پیوستن به گروه'}
                </button>
                <Link href="/chat" className="mt-6 inline-block font-bold text-accent">
                  فعلاً نه، برگشت به چت‌ها
                </Link>
              </>
            )}
          </>
        )}
      </div>
    </SceneCard>
  );
}
