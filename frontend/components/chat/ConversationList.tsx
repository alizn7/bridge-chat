'use client';

import { BellOff, Plus, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import Avatar from '@/components/Avatar';
import { useSession } from '@/components/SessionProvider';
import { Empty, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { conversationName, listTime, messageSummary, num, peerOf, personName, previewText } from '@/lib/format';
import type { Conversation, Message, Person } from '@/lib/types';
import { reportError, useChat } from './ChatProvider';
import NewChatModal from './NewChatModal';

function Row({ conversation: c, active }: { conversation: Conversation; active: boolean }) {
  const { me } = useSession();
  const { typing, outbox } = useChat();
  const peer = peerOf(c, me.id);
  const name = conversationName(c, me.id);
  const typers = Object.values(typing[c.id] ?? {});
  const waiting = outbox.findLast((i) => i.conversationId === c.id);

  return (
    <Link
      href={`/chat/${c.id}`}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-3 rounded-[26px] px-3 py-3 transition ${active ? 'bg-selected' : 'hover:bg-field'}`}
    >
      <Avatar
        avatar={c.isGroup ? c.avatar : peer?.avatar}
        name={name}
        seed={c.isGroup ? c.id : (peer?.id ?? 0)}
        group={c.isGroup}
        online={peer?.online}
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-[15px] font-bold">{name}</span>
          {c.muted && <BellOff size={14} className="shrink-0 text-muted" aria-label="بی‌صدا" />}
          <time className="ms-auto shrink-0 text-xs text-muted">{listTime(c.lastMessageAt)}</time>
        </span>
        <span className="mt-1 flex h-6 items-center gap-2">
          {typers.length > 0 ? (
            <span className="truncate text-sm font-semibold text-accent">
              {c.isGroup ? `${typers[0]} در حال نوشتن…` : 'در حال نوشتن…'}
            </span>
          ) : (
            <span className="truncate text-sm text-muted">
              {waiting
                ? `در صف ارسال: ${waiting.content}`
                : c.lastMessage
                  ? previewText(c.lastMessage, me.id, c.isGroup)
                  : 'هنوز پیامی نیست'}
            </span>
          )}
          {c.unread > 0 && (
            <span
              className={`ms-auto grid h-6 min-w-6 shrink-0 place-items-center rounded-full px-1.5 text-[13px] font-bold ${
                c.muted ? 'bg-line text-ink' : 'bg-coral text-coral-ink'
              }`}
              aria-label={`${num(c.unread)} پیام خوانده‌نشده`}
            >
              {num(c.unread)}
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="px-3 pb-1 pt-4 text-[13px] font-bold text-muted">{children}</h2>;
}

export default function ConversationList({ className = '' }: { className?: string }) {
  const { me } = useSession();
  const { sorted, loaded, put, conversations } = useChat();
  const router = useRouter();
  const activeId = Number(useParams().id) || null;
  const [query, setQuery] = useState('');
  const [people, setPeople] = useState<Person[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState(false);

  const term = query.trim();
  const clean = term.replace(/^@/, '');

  useEffect(() => {
    if (clean.length < 2) {
      setPeople([]);
      setMessages([]);
      return;
    }
    let stale = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      const byUsername = term.startsWith('@');
      const [users, found] = await Promise.all([
        api.searchUsers(clean).catch(() => ({ users: [] })),
        byUsername ? { messages: [] } : api.searchMessages(clean).catch(() => ({ messages: [] })),
      ]);
      if (stale) return;
      setPeople(users.users);
      setMessages(found.messages);
      setSearching(false);
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [clean, term]);

  const matches = useMemo(() => {
    if (!term) return sorted;
    const lower = clean.toLowerCase();
    return sorted.filter(
      (c) =>
        conversationName(c, me.id).toLowerCase().includes(lower) ||
        peerOf(c, me.id)?.username.toLowerCase().includes(lower)
    );
  }, [sorted, term, clean, me.id]);

  const known = new Set(sorted.map((c) => peerOf(c, me.id)?.id));
  const strangers = people.filter((p) => !known.has(p.id));

  const start = async (person: Person) => {
    try {
      const { conversation } = await api.startDirect(person.id);
      put(conversation);
      setQuery('');
      router.push(`/chat/${conversation.id}`);
    } catch (e) {
      reportError(e);
    }
  };

  return (
    <section
      aria-label="فهرست گفت‌وگوها"
      className={`flex min-h-0 flex-col rounded-b-panel bg-panel md:rounded-panel ${className}`}
    >
      <header className="flex items-center justify-between px-5 pb-3 pt-5">
        <h1 className="font-display text-[29px] leading-none">گفت‌وگوها</h1>
        <button className="icon-btn" onClick={() => setCreating(true)} aria-label="گفت‌وگوی تازه" title="گفت‌وگوی تازه">
          <Plus size={22} />
        </button>
      </header>
      <div className="px-[18px]">
        <label className="flex h-[49px] items-center gap-3 rounded-full bg-field px-4 text-muted focus-within:ring-2 focus-within:ring-lagoon">
          <Search size={20} className="shrink-0" aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جست‌وجوی نام یا @کاربر"
            aria-label="جست‌وجوی گفت‌وگو، کاربر یا پیام"
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted"
          />
          {query && (
            <button onClick={() => setQuery('')} aria-label="پاک کردن جست‌وجو" className="p-1">
              <X size={17} />
            </button>
          )}
        </label>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-3 pt-3">
        {!loaded ? (
          <div className="space-y-3 px-3 pt-2" role="status" aria-label="در حال بارگذاری">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-[52px] w-[52px] rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-1/3 rounded-full" />
                  <Skeleton className="h-3 w-2/3 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            {matches.map((c) => (
              <Row key={c.id} conversation={c} active={c.id === activeId} />
            ))}

            {!term && sorted.length === 0 && (
              <div className="px-6 py-14 text-center">
                <p className="mb-5 leading-8 text-muted">هنوز گفت‌وگویی ندارید. یک نفر را پیدا کنید یا گروه بسازید.</p>
                <button className="btn btn-primary" onClick={() => setCreating(true)}>
                  گفت‌وگوی تازه
                </button>
              </div>
            )}

            {strangers.length > 0 && <SectionTitle>کاربران</SectionTitle>}
            {strangers.map((p) => (
              <button
                key={p.id}
                onClick={() => start(p)}
                className="flex w-full items-center gap-3 rounded-[26px] px-3 py-2.5 text-start transition hover:bg-field"
              >
                <Avatar avatar={p.avatar} name={personName(p)} seed={p.id} className="h-11 w-11" />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-bold">{personName(p)}</span>
                  <span className="block truncate text-sm text-muted" dir="ltr">
                    @{p.username}
                  </span>
                </span>
              </button>
            ))}

            {messages.length > 0 && <SectionTitle>پیام‌ها</SectionTitle>}
            {messages.map((m) => {
              const c = conversations[m.conversationId];
              if (!c) return null;
              return (
                <Link
                  key={m.id}
                  href={`/chat/${m.conversationId}?m=${m.id}`}
                  className="block rounded-[22px] px-3 py-2.5 transition hover:bg-field"
                >
                  <span className="flex items-center gap-2 text-sm">
                    <span className="truncate font-bold">{conversationName(c, me.id)}</span>
                    <time className="ms-auto shrink-0 text-xs text-muted">{listTime(m.createdAt)}</time>
                  </span>
                  <span className="mt-0.5 line-clamp-2 text-sm leading-6 text-muted">
                    {m.sender.id === me.id ? 'شما' : personName(m.sender)}: {messageSummary(m)}
                  </span>
                </Link>
              );
            })}

            {term && !searching && matches.length + strangers.length + messages.length === 0 && (
              <Empty>چیزی با «{term}» پیدا نشد.</Empty>
            )}
          </>
        )}
      </div>
      {creating && <NewChatModal onClose={() => setCreating(false)} />}
    </section>
  );
}
