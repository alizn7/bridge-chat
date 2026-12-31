'use client';

import { Check, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import Avatar from '@/components/Avatar';
import { useSession } from '@/components/SessionProvider';
import { Modal, Segments } from '@/components/ui';
import { api } from '@/lib/api';
import { num, peerOf, personName } from '@/lib/format';
import type { Person } from '@/lib/types';
import { reportError, useChat } from './ChatProvider';
import EmblemPicker from './EmblemPicker';

export default function NewChatModal({ onClose }: { onClose: () => void }) {
  const { me } = useSession();
  const { sorted, put } = useChat();
  const router = useRouter();
  const [mode, setMode] = useState<'direct' | 'group'>('direct');
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Person[]>([]);
  const [searched, setSearched] = useState(false);
  const [picked, setPicked] = useState<Person[]>([]);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<string>('g1');
  const [busy, setBusy] = useState(false);

  const contacts = useMemo(
    () => sorted.map((c) => peerOf(c, me.id)).filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [sorted, me.id]
  );

  useEffect(() => {
    const q = query.trim();
    setSearched(false);
    if (q.replace('@', '').length < 2) return setFound([]);
    let stale = false;
    const timer = setTimeout(() => {
      api
        .searchUsers(q)
        .then(({ users }) => {
          if (stale) return;
          setFound(users);
          setSearched(true);
        })
        .catch(reportError);
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [query]);

  const list: Person[] = query.trim().length >= 2 ? found : contacts;
  const isPicked = (p: Person) => picked.some((x) => x.id === p.id);

  const choose = async (p: Person) => {
    if (mode === 'group') {
      setPicked((prev) => (isPicked(p) ? prev.filter((x) => x.id !== p.id) : [...prev, p]));
      return;
    }
    try {
      const { conversation } = await api.startDirect(p.id);
      put(conversation);
      onClose();
      router.push(`/chat/${conversation.id}`);
    } catch (e) {
      reportError(e);
    }
  };

  const createGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { conversation } = await api.createGroup({ name: name.trim(), avatar, memberIds: picked.map((p) => p.id) });
      put(conversation);
      onClose();
      router.push(`/chat/${conversation.id}`);
    } catch (error) {
      reportError(error);
      setBusy(false);
    }
  };

  return (
    <Modal title="گفت‌وگوی تازه" onClose={onClose}>
      <form onSubmit={createGroup}>
        <Segments
          label="نوع گفت‌وگو"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'direct', label: 'با یک نفر' },
            { value: 'group', label: 'گروه' },
          ]}
        />

        {mode === 'group' && (
          <div className="mt-4 space-y-4">
            <div>
              <label className="label" htmlFor="group-name">
                نام گروه
              </label>
              <input
                id="group-name"
                className="input"
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثلاً تیم طراحی"
              />
            </div>
            <EmblemPicker label="نشان گروه" group value={avatar} onChange={setAvatar} />
          </div>
        )}

        <label className="mt-4 flex h-12 items-center gap-3 rounded-full bg-field px-4 text-muted focus-within:ring-2 focus-within:ring-lagoon">
          <Search size={18} aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
            placeholder={mode === 'group' ? 'جست‌وجوی عضو' : 'نام یا نام کاربری'}
            aria-label="جست‌وجوی کاربر"
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted"
          />
        </label>

        <div className="mt-2 max-h-60 min-h-24 overflow-y-auto">
          {list.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={mode === 'group' ? isPicked(p) : undefined}
              onClick={() => choose(p)}
              className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-start transition hover:bg-field"
            >
              <Avatar avatar={p.avatar} name={personName(p)} seed={p.id} className="h-10 w-10" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold">{personName(p)}</span>
                <span className="block truncate text-start text-[13px] text-muted">
                  <bdi dir="ltr">@{p.username}</bdi>
                </span>
              </span>
              {mode === 'group' && (
                <span
                  className={`grid h-6 w-6 place-items-center rounded-full ${isPicked(p) ? 'bg-coral text-coral-ink' : 'border-2 border-line'}`}
                >
                  {isPicked(p) && <Check size={15} strokeWidth={3} />}
                </span>
              )}
            </button>
          ))}
          {list.length === 0 && (
            <p className="px-3 py-7 text-center text-sm leading-7 text-muted">
              {searched ? 'کسی با این نام پیدا نشد.' : 'حداقل دو نویسه از نام یا نام کاربری را بنویسید.'}
            </p>
          )}
        </div>

        {mode === 'group' && (
          <button className="btn btn-primary mt-4 w-full" disabled={busy || name.trim().length < 2}>
            {picked.length > 0 ? `ساخت گروه با ${num(picked.length + 1)} عضو` : 'ساخت گروه'}
          </button>
        )}
      </form>
    </Modal>
  );
}
