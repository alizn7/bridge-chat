'use client';

import { ArrowDown, ArrowRight, Bell, BellOff, Link2, Pin, Search, WifiOff, X } from 'lucide-react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import Avatar from '@/components/Avatar';
import { reportError, useChat, type Upload } from '@/components/chat/ChatProvider';
import Composer from '@/components/chat/Composer';
import InfoPanel, { inviteUrl } from '@/components/chat/InfoPanel';
import Lightbox from '@/components/chat/Lightbox';
import MessageBubble, { type BubbleHandlers, type Delivery } from '@/components/chat/MessageBubble';
import MessageMenu, { type MenuTarget } from '@/components/chat/MessageMenu';
import { useSession } from '@/components/SessionProvider';
import { ConfirmModal, Empty, LoadError, Modal, copyWithToast, type Confirmation } from '@/components/ui';
import { api } from '@/lib/api';
import {
  conversationName, dateTime, dayLabel, fileSize, lastSeen, messageSummary, num, peerOf, personName,
} from '@/lib/format';
import type { Message, OutboxItem } from '@/lib/types';

const GROUP_GAP = 5 * 60 * 1000;
const NEAR_BOTTOM = 140;

const sameDay = (a: string, b: string) => new Date(a).toDateString() === new Date(b).toDateString();

const together = (a: Message | undefined, b: Message | undefined) =>
  Boolean(
    a && b && a.sender.id === b.sender.id && a.type !== 'system' && b.type !== 'system' &&
      sameDay(a.createdAt, b.createdAt) && new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() < GROUP_GAP
  );

function SearchModal({ conversationId, onPick, onClose }: { conversationId: number; onPick: (id: number) => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Message[] | null>(null);
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return setResults(null);
    let stale = false;
    const timer = setTimeout(() => {
      api
        .searchMessages(q, conversationId)
        .then((r) => !stale && setResults(r.messages))
        .catch(reportError);
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [query, conversationId]);

  return (
    <Modal title="جست‌وجو در پیام‌ها" onClose={onClose}>
      <input autoFocus className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="کلمه‌ای از پیام" aria-label="متن جست‌وجو" />
      <div className="mt-3 min-h-40">
        {results?.length === 0 && <Empty>پیامی با این متن پیدا نشد.</Empty>}
        {results?.map((m) => (
          <button key={m.id} onClick={() => onPick(m.id)} className="block w-full rounded-2xl px-3 py-2.5 text-start hover:bg-field">
            <span className="flex justify-between gap-3 text-sm">
              <b>{personName(m.sender)}</b>
              <time className="text-xs text-muted">{dateTime(m.createdAt)}</time>
            </span>
            <span className="mt-1 line-clamp-2 text-sm leading-6 text-muted">{messageSummary(m)}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

function Pending({ item, upload, onRetry, onDiscard, meId }: {
  item: OutboxItem | Upload;
  upload?: Upload;
  meId: number;
  onRetry: () => void;
  onDiscard: () => void;
}) {
  const message: Message = {
    id: 0,
    clientId: item.clientId,
    conversationId: item.conversationId,
    type: 'text',
    content: upload ? upload.caption : (item as OutboxItem).content,
    sender: { id: meId, username: '', displayName: null },
    attachment: null,
    reactions: [],
    replyTo: item.replyTo,
    editedAt: null,
    deletedAt: null,
    createdAt: item.createdAt,
  };
  const percent = Math.round((upload?.progress ?? 0) * 100);
  return (
    <div>
      <MessageBubble
        message={message}
        meId={meId}
        group={false}
        first
        last={!item.error}
        delivery={item.error ? 'failed' : 'waiting'}
        preview={
          upload && (
            <div className="relative">
              {upload.preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={upload.preview} alt="" width={upload.width} height={upload.height} className="h-auto max-h-64 w-60 object-cover opacity-75" />
              ) : (
                <p className="px-3 py-3 text-sm font-bold">
                  {upload.kind === 'voice' ? 'پیام صوتی' : <bdi>{upload.name}</bdi>}
                  <span className="mt-1 block text-xs font-normal opacity-75">{fileSize(upload.size)}</span>
                </p>
              )}
              {!item.error && (
                <div
                  role="progressbar"
                  aria-valuenow={percent}
                  aria-label="فرستادن فایل"
                  className="absolute inset-x-3 bottom-2 h-1.5 overflow-hidden rounded-full bg-black/25"
                >
                  <div className="h-full rounded-full bg-amber transition-all" style={{ width: `${percent}%` }} />
                </div>
              )}
            </div>
          )
        }
      />
      {item.error && (
        <div className="mb-4 flex items-center justify-end gap-3 text-sm" role="alert">
          <span className="text-accent">{item.error}</span>
          <button className="font-bold underline underline-offset-4" onClick={onRetry}>
            دوباره
          </button>
          <button className="font-bold underline underline-offset-4" onClick={onDiscard}>
            حذف
          </button>
        </div>
      )}
    </div>
  );
}

function ThreadView({ id }: { id: number }) {
  const { me } = useSession();
  const chat = useChat();
  const { conversations, threads, typing, loaded, connected, outbox, uploads, put } = chat;
  const { setActive, openThread, loadOlder, loadNewer, markRead } = chat;
  const router = useRouter();
  const target = Number(useSearchParams().get('m')) || null;

  const conversation = conversations[id];
  const thread = threads[id];
  const messages = useMemo(() => thread?.messages ?? [], [thread]);
  const pending = useMemo(
    () =>
      [...outbox.filter((i) => i.conversationId === id), ...uploads.filter((u) => u.conversationId === id)].sort((a, b) =>
        a.createdAt.localeCompare(b.createdAt)
      ),
    [outbox, uploads, id]
  );

  const [error, setError] = useState('');
  const [infoOpen, setInfoOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [image, setImage] = useState<{ id: string; name: string; caption: string } | null>(null);
  const [ask, setAsk] = useState<Confirmation | null>(null);
  const [flash, setFlash] = useState<number | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [unreadFrom, setUnreadFrom] = useState<number | null>(null);

  const scroller = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ height: number; top: number } | null>(null);
  const placed = useRef(false);
  const loading = useRef(false);
  const jumping = useRef<number | null>(null);
  const atBottomRef = useRef(true);
  const lastTop = useRef(0);

  useEffect(() => {
    setActive(id);
    return () => setActive(null);
  }, [id, setActive]);

  const load = useCallback(
    (around?: number) => {
      setError('');
      jumping.current = around ?? null;
      return openThread(id, around)
        .then(() => requestAnimationFrame(() => (jumping.current = null)))
        .catch((e: Error) => setError(e.message));
    },
    [id, openThread]
  );

  const missing = loaded && Boolean(conversation) && !thread;
  useEffect(() => {
    if (missing) void load(target ?? undefined);
  }, [missing, load, target]);

  const jump = useCallback(
    (messageId: number) => {
      const el = document.getElementById(`m-${messageId}`);
      if (!el) return void load(messageId);
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      setFlash(null);
      requestAnimationFrame(() => setFlash(messageId));
    },
    [load]
  );

  const handledTarget = useRef<number | null>(null);
  useEffect(() => {
    if (!target || !thread || handledTarget.current === target) return;
    handledTarget.current = target;
    jump(target);
  }, [target, thread, jump]);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 1900);
    return () => clearTimeout(timer);
  }, [flash]);

  const lastId = messages.at(-1)?.id ?? 0;
  const lastMine = messages.at(-1)?.sender.id === me.id;
  const previousLast = useRef(0);

  // Tells the scroll handler that the view was placed on purpose, not pushed by new content.
  const settle = (el: HTMLElement) => {
    lastTop.current = el.scrollTop;
    atBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM;
    setAtBottom(atBottomRef.current);
  };

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || messages.length === 0) return;

    if (jumping.current) {
      const wanted = document.getElementById(`m-${jumping.current}`);
      if (wanted) {
        wanted.scrollIntoView({ block: 'center' });
        settle(el);
        setFlash(jumping.current);
        jumping.current = null;
        placed.current = true;
        previousLast.current = lastId;
      }
      return;
    }
    if (!placed.current) {
      placed.current = true;
      previousLast.current = lastId;
      const firstUnread =
        conversation && conversation.unread > 0
          ? messages.find((m) => m.id > conversation.lastReadId && m.sender.id !== me.id && m.type !== 'system')
          : undefined;
      setUnreadFrom(firstUnread?.id ?? null);
      const node = firstUnread && document.getElementById(`m-${firstUnread.id}`);
      if (node) el.scrollTop += node.getBoundingClientRect().top - el.getBoundingClientRect().top - 110;
      else el.scrollTop = el.scrollHeight;
      settle(el);
      return;
    }
    if (anchor.current) {
      el.scrollTop = anchor.current.top + (el.scrollHeight - anchor.current.height);
      anchor.current = null;
      return;
    }
    if (lastId !== previousLast.current) {
      if (atBottomRef.current || lastMine) el.scrollTop = el.scrollHeight;
      previousLast.current = lastId;
    }
  }, [messages, lastId, lastMine, conversation, me.id]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && pending.length > 0) el.scrollTop = el.scrollHeight;
  }, [pending.length]);

  // Images and the on-screen keyboard change the height after the first scroll.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (atBottomRef.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [Boolean(conversation)]); // eslint-disable-line react-hooks/exhaustive-deps

  const read = useCallback(() => {
    if (!document.hidden && atBottomRef.current && lastId > 0 && thread && !thread.hasNewer) markRead(id, lastId);
  }, [id, lastId, thread, markRead]);

  useEffect(() => {
    read();
    document.addEventListener('visibilitychange', read);
    return () => document.removeEventListener('visibilitychange', read);
  }, [read]);

  const onScroll = async () => {
    const el = scroller.current;
    if (!el || !thread) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const movedUp = el.scrollTop < lastTop.current;
    lastTop.current = el.scrollTop;
    const bottom = distance < NEAR_BOTTOM;
    if (!bottom && atBottomRef.current && !movedUp) {
      // The content grew under us; the reader did not scroll away.
      el.scrollTop = el.scrollHeight;
      return;
    }
    if (bottom !== atBottomRef.current) {
      atBottomRef.current = bottom;
      setAtBottom(bottom);
      if (bottom) read();
    }
    if (loading.current || !placed.current) return;
    try {
      if (el.scrollTop < 300 && thread.hasMore) {
        loading.current = true;
        await loadOlder(id);
      } else if (distance < 300 && thread.hasNewer) {
        loading.current = true;
        atBottomRef.current = false;
        await loadNewer(id);
      }
    } catch (e) {
      reportError(e);
    } finally {
      loading.current = false;
    }
  };

  // Remember the position right before older messages are added above it.
  const firstId = messages[0]?.id;
  const previousFirst = useRef(firstId);
  if (previousFirst.current !== firstId) {
    const el = scroller.current;
    if (el && placed.current && previousFirst.current && firstId && firstId < previousFirst.current && !jumping.current) {
      anchor.current = { height: el.scrollHeight, top: el.scrollTop };
    }
    previousFirst.current = firstId;
  }

  const toBottom = () => {
    if (thread?.hasNewer) {
      placed.current = false;
      atBottomRef.current = true;
      setAtBottom(true);
      return void load();
    }
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' });
  };

  const react = useCallback((m: Message, emoji: string) => void api.react(m.id, emoji).catch(reportError), []);

  const handlers = useMemo<BubbleHandlers>(
    () => ({
      onMenu: (message, x, y) => setMenu({ message, x, y }),
      onReply: (m) => {
        setEditing(null);
        setReplyTo(m);
      },
      onReact: react,
      onJump: jump,
      onImage: (m) => m.attachment && setImage({ id: m.attachment.id, name: m.attachment.name, caption: m.content }),
    }),
    [react, jump]
  );

  const delivery = useCallback(
    (m: Message): Delivery =>
      conversation?.members.some((x) => x.id !== me.id && x.lastReadId >= m.id) ? 'read' : 'sent',
    [conversation, me.id]
  );

  if (loaded && !conversation) {
    return (
      <div className="grid h-full place-items-center bg-panel p-8 text-center md:rounded-panel">
        <div>
          <p className="mb-5 leading-8 text-muted">این گفت‌وگو پیدا نشد یا دیگر عضو آن نیستید.</p>
          <button className="btn btn-primary" onClick={() => router.replace('/chat')}>
            برگشت به گفت‌وگوها
          </button>
        </div>
      </div>
    );
  }
  if (!conversation) return <div className="chat-pattern h-full md:rounded-panel" />;

  const peer = peerOf(conversation, me.id);
  const name = conversationName(conversation, me.id);
  const typers = Object.values(typing[id] ?? {});
  const onlineCount = conversation.members.filter((m) => m.online).length;
  const subtitle =
    typers.length > 0
      ? conversation.isGroup
        ? `${typers.slice(0, 2).join(' و ')} در حال نوشتن…`
        : 'در حال نوشتن…'
      : conversation.isGroup
        ? `${num(conversation.members.length)} عضو، ${num(onlineCount)} نفر آنلاین`
        : peer?.online
          ? 'آنلاین'
          : lastSeen(peer?.lastSeenAt ?? null);
  const canPin = !conversation.isGroup || conversation.role === 'OWNER';

  const clearContext = () => {
    setReplyTo(null);
    setEditing(null);
  };
  const replyRef: Message['replyTo'] = replyTo && {
    id: replyTo.id,
    type: replyTo.type,
    content: replyTo.content.slice(0, 160),
    deleted: false,
    sender: replyTo.sender,
  };
  const sendFiles = (files: File[]) => {
    files.slice(0, 10).forEach((file) => void chat.sendFile(id, file, '', replyRef));
    if (files.length > 10) toast.error('هر بار حداکثر ۱۰ فایل فرستاده می‌شود');
    clearContext();
  };
  const beforeSend = () => {
    setUnreadFrom(null);
    if (thread?.hasNewer) toBottom();
  };
  const pinMessage = async (messageId: number | null) => {
    try {
      put((await api.pin(id, messageId)).conversation);
    } catch (e) {
      reportError(e);
    }
  };

  return (
    <div className="flex h-full gap-3">
      <section
        aria-label={`گفت‌وگو با ${name}`}
        className={`relative min-w-0 flex-1 flex-col overflow-hidden bg-panel md:rounded-panel ${infoOpen ? 'hidden xl:flex' : 'flex'}`}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes('Files')) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          sendFiles([...e.dataTransfer.files]);
        }}
      >
        <header className="flex h-[74px] shrink-0 items-center gap-1 px-2 md:h-[78px] md:px-[18px]">
          <button className="icon-btn md:hidden" onClick={() => router.push('/chat')} aria-label="برگشت به گفت‌وگوها">
            <ArrowRight size={22} />
          </button>
          <button
            className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl text-start"
            onClick={() => setInfoOpen(true)}
            aria-label={`مشخصات ${name}`}
          >
            <Avatar
              avatar={conversation.isGroup ? conversation.avatar : peer?.avatar}
              name={name}
              seed={conversation.isGroup ? id : (peer?.id ?? 0)}
              group={conversation.isGroup}
              className="h-11 w-11 md:h-[52px] md:w-[52px]"
            />
            <span className="min-w-0">
              <span className="block truncate font-bold md:text-[17px]">{name}</span>
              <span className={`block truncate text-[13px] md:text-sm ${typers.length > 0 ? 'font-semibold text-accent' : 'text-muted'}`} aria-live="polite">
                {subtitle}
              </span>
            </span>
          </button>
          <button className="icon-btn" onClick={() => setSearchOpen(true)} aria-label="جست‌وجو در پیام‌ها" title="جست‌وجو">
            <Search size={20} />
          </button>
          {conversation.inviteLink && (
            <button
              className="icon-btn"
              aria-label="کپی لینک دعوت"
              title="کپی لینک دعوت"
              onClick={() => copyWithToast(inviteUrl(conversation.inviteLink!), 'لینک دعوت کپی شد')}
            >
              <Link2 size={21} className="-rotate-45" />
            </button>
          )}
          <button
            className="icon-btn"
            aria-pressed={conversation.muted}
            aria-label={conversation.muted ? 'صدادار کردن گفت‌وگو' : 'بی‌صدا کردن گفت‌وگو'}
            title={conversation.muted ? 'صدادار کردن' : 'بی‌صدا کردن'}
            onClick={() =>
              api
                .mute(id, !conversation.muted)
                .then(() => {
                  put({ ...conversation, muted: !conversation.muted });
                  toast.success(conversation.muted ? 'اعلان این گفت‌وگو روشن شد' : 'اعلان این گفت‌وگو خاموش شد');
                })
                .catch(reportError)
            }
          >
            {conversation.muted ? <BellOff size={20} /> : <Bell size={20} />}
          </button>
        </header>

        <div className="chat-pattern relative flex min-h-0 flex-1 flex-col">
          {!connected && (
            <div className="flex items-center justify-center gap-2 bg-amber px-4 py-1.5 text-sm font-semibold text-[#08282f]" role="status">
              <WifiOff size={16} />
              ارتباط قطع است. پیام‌ها بعد از وصل شدن فرستاده می‌شوند.
            </div>
          )}
          {conversation.pinned && !conversation.pinned.deletedAt && (
            <div className="absolute inset-x-3 top-2.5 z-10 flex h-11 items-center rounded-[20px] bg-panel shadow-sm md:inset-x-4" style={connected ? undefined : { top: 42 }}>
              <button className="flex h-full min-w-0 flex-1 items-center gap-3 px-4 text-start text-[15px]" onClick={() => jump(conversation.pinned!.id)}>
                <Pin size={18} className="shrink-0 text-coral" aria-hidden="true" />
                <span className="truncate">
                  <b>سنجاق‌شده:</b> {messageSummary(conversation.pinned)}
                </span>
              </button>
              {canPin && (
                <button className="icon-btn h-10 w-10" onClick={() => pinMessage(null)} aria-label="برداشتن سنجاق">
                  <X size={17} />
                </button>
              )}
            </div>
          )}

          <div ref={scroller} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain [overflow-anchor:none]">
            <div className={`flex min-h-full flex-col justify-end px-3 pb-3 md:px-[22px] ${conversation.pinned ? 'pt-[70px]' : 'pt-5'}`} role="log" aria-label="پیام‌ها">
              {error && !thread && (
                <div className="m-auto rounded-panel bg-panel">
                  <LoadError message={error} onRetry={() => load()} />
                </div>
              )}
              {thread?.hasMore && <p className="py-3 text-center text-sm text-muted">در حال آوردن پیام‌های قدیمی‌تر…</p>}
              {thread && messages.length === 0 && pending.length === 0 && (
                <p className="m-auto rounded-full bg-panel px-6 py-3 text-muted">هنوز پیامی نیست. شما شروع کنید.</p>
              )}
              {messages.map((m, i) => {
                const before = messages[i - 1];
                const newDay = !before || !sameDay(before.createdAt, m.createdAt);
                return (
                  <div key={m.id}>
                    {newDay && (
                      <p className="mx-auto mb-4 mt-2 w-fit rounded-full bg-panel/80 px-4 py-1 text-[13px] font-semibold text-muted">
                        {dayLabel(m.createdAt)}
                      </p>
                    )}
                    {unreadFrom === m.id && (
                      <p className="my-4 flex items-center gap-3 text-[13px] font-bold text-accent before:h-0.5 before:flex-1 before:rounded before:bg-coral/40 after:h-0.5 after:flex-1 after:rounded after:bg-coral/40">
                        پیام‌های تازه
                      </p>
                    )}
                    <MessageBubble
                      message={m}
                      meId={me.id}
                      group={conversation.isGroup}
                      first={newDay || !together(before, m)}
                      last={!together(m, messages[i + 1])}
                      delivery={m.sender.id === me.id ? delivery(m) : undefined}
                      handlers={handlers}
                      flash={flash === m.id}
                    />
                  </div>
                );
              })}
              {!thread?.hasNewer &&
                pending.map((item) => (
                  <Pending
                    key={item.clientId}
                    item={item}
                    upload={'blob' in item ? item : undefined}
                    meId={me.id}
                    onRetry={() => chat.retry(item.clientId)}
                    onDiscard={() => chat.discard(item.clientId)}
                  />
                ))}
              {typers.length > 0 && (
                <div className="mb-3 flex w-fit items-center gap-1.5 rounded-[20px] rounded-br-[5px] bg-bubble px-4 py-3.5" aria-hidden="true">
                  {[0, 1, 2].map((n) => (
                    <span key={n} className="h-2 w-2 animate-dot rounded-full bg-muted" style={{ animationDelay: `${n * 0.16}s` }} />
                  ))}
                </div>
              )}
            </div>
          </div>

          {(!atBottom || thread?.hasNewer) && (
            <button
              onClick={toBottom}
              className="absolute bottom-[92px] left-5 z-10 grid h-12 w-12 animate-rise place-items-center rounded-full bg-panel text-muted shadow-lg hover:text-ink"
              aria-label="رفتن به آخرین پیام"
            >
              <ArrowDown size={21} />
              {conversation.unread > 0 && (
                <span className="absolute -top-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-coral px-1.5 text-xs font-bold text-coral-ink">
                  {num(conversation.unread)}
                </span>
              )}
            </button>
          )}

          <Composer
            conversationId={id}
            replyTo={replyTo}
            editing={editing}
            onCancel={clearContext}
            onSend={(text) => {
              beforeSend();
              chat.sendText(id, text, replyRef);
              clearContext();
            }}
            onSaveEdit={(text) =>
              api.editMessage(editing!.id, text).then(
                () => true,
                (e) => {
                  reportError(e);
                  return false;
                }
              )
            }
            onEditLast={() => {
              const mine = messages.findLast((m) => m.sender.id === me.id && !m.deletedAt && (m.type === 'text' || m.content));
              if (mine && mine.type !== 'system') setEditing(mine);
            }}
            onVoice={(blob, seconds) => {
              beforeSend();
              chat.sendVoice(id, blob, seconds, replyRef);
              clearContext();
            }}
            onFiles={(files) => {
              beforeSend();
              sendFiles(files);
            }}
            onTyping={(active) => chat.setTyping(id, active)}
          />
        </div>

        {dragging && (
          <div className="pointer-events-none absolute inset-3 z-20 grid place-items-center rounded-panel border-[3px] border-dashed border-coral bg-panel/90">
            <p className="font-display text-3xl">فایل را همین‌جا رها کنید</p>
          </div>
        )}
      </section>

      <div className={`w-full shrink-0 xl:block xl:w-[296px] ${infoOpen ? '' : 'hidden'}`}>
        <InfoPanel
          key={id}
          conversation={conversation}
          onBack={() => setInfoOpen(false)}
          onImage={(m) => setImage({ ...m, caption: '' })}
        />
      </div>

      {menu && (
        <MessageMenu
          target={menu}
          meId={me.id}
          canPin={canPin}
          canModerate={conversation.isGroup && conversation.role === 'OWNER'}
          pinned={conversation.pinned?.id === menu.message.id}
          onClose={() => setMenu(null)}
          onReact={react}
          onReply={handlers.onReply}
          onCopy={(m) => void copyWithToast(m.content, 'متن پیام کپی شد')}
          onEdit={(m) => {
            setReplyTo(null);
            setEditing(m);
          }}
          onPin={(m, pin) => void pinMessage(pin ? m.id : null)}
          onDelete={(m) =>
            setAsk({
              title: 'حذف پیام',
              body: 'این پیام برای همه‌ی اعضای گفت‌وگو حذف می‌شود و برنمی‌گردد.',
              action: 'حذف برای همه',
              run: () => api.deleteMessage(m.id),
            })
          }
        />
      )}
      {searchOpen && (
        <SearchModal
          conversationId={id}
          onClose={() => setSearchOpen(false)}
          onPick={(messageId) => {
            setSearchOpen(false);
            jump(messageId);
          }}
        />
      )}
      {image && <Lightbox {...image} onClose={() => setImage(null)} />}
      {ask && <ConfirmModal ask={ask} onClose={() => setAsk(null)} />}
    </div>
  );
}

export default function ThreadPage() {
  const id = Number(useParams().id);
  return (
    <Suspense>
      <ThreadView key={id} id={id} />
    </Suspense>
  );
}
