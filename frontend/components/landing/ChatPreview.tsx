'use client';

import { Bell, Link2, Paperclip, Pin, SendHorizontal, Smile } from 'lucide-react';
import { useState } from 'react';
import Avatar from '@/components/Avatar';
import MessageBubble, { type BubbleHandlers } from '@/components/chat/MessageBubble';
import type { Message, Person } from '@/lib/types';

const me: Person = { id: 1, username: 'ali.dev', displayName: 'علی', avatar: 'p1' };
const sara: Person = { id: 2, username: 'sara.design', displayName: 'سارا', avatar: 'p2' };
const nima: Person = { id: 3, username: 'nima', displayName: 'نیما', avatar: 'p3' };

const message = (id: number, sender: Person, at: string, content: string, extra: Partial<Message> = {}): Message => ({
  id: -id,
  clientId: null,
  conversationId: 0,
  type: 'text',
  content,
  sender,
  attachment: null,
  reactions: [],
  replyTo: null,
  editedAt: null,
  deletedAt: null,
  // No time zone: the sample shows the same hour everywhere.
  createdAt: `2026-12-30T${at}:00`,
  ...extra,
});

const initial: Message[] = [
  message(1, sara, '09:12', 'نسخه‌ی تازه‌ی داشبورد آماده شد.', {
    reactions: [
      { emoji: '😍', userIds: [3, 4, 5] },
      { emoji: '👏', userIds: [3, 4] },
    ],
  }),
  message(2, nima, '09:18', 'خیلی تمیز شده. ستون کناری کمی باریک نیست؟'),
  message(3, me, '09:21', 'روی گوشی امتحانش کردم، خوب جا می‌شود.', {
    replyTo: { id: -2, type: 'text', content: 'ستون کناری کمی باریک نیست؟', deleted: false, sender: nima },
  }),
];

const rows = [
  { name: 'تیم طراحی محصول', text: 'شما: روی گوشی امتحانش کردم، خوب جا می‌شود.', at: '۰۹:۲۱', avatar: 'g1', group: true, active: true },
  { name: 'سارا', text: 'در حال نوشتن…', at: '۱۰:۰۵', avatar: 'p2', online: true, typing: true, unread: '۲' },
  { name: 'کوهنوردی جمعه', text: 'نگار: چادر را من می‌آورم.', at: 'دیروز', avatar: 'g2', group: true, unread: '۵' },
  { name: 'زیرساخت و استقرار', text: 'شما: لاگ‌ها را هم دیدم. خطایی نیست.', at: 'دوشنبه', avatar: 'g3', group: true },
  { name: 'هستی', text: 'متن راهنما را کوتاه‌تر کردم.', at: 'دوشنبه', avatar: 'p4', online: true },
];

export default function ChatPreview() {
  const [messages, setMessages] = useState(initial);
  const [text, setText] = useState('');

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;
    const now = new Date();
    const at = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setMessages((list) => [...list.slice(-3), message(list.length + Date.now(), me, at, content)]);
    setText('');
  };

  const handlers: BubbleHandlers = {
    onMenu: () => undefined,
    onReply: () => undefined,
    onJump: () => undefined,
    onImage: () => undefined,
    onReact: (m, emoji) =>
      setMessages((list) =>
        list.map((x) =>
          x.id !== m.id
            ? x
            : {
                ...x,
                reactions: x.reactions.map((r) =>
                  r.emoji !== emoji
                    ? r
                    : { emoji, userIds: r.userIds.includes(1) ? r.userIds.filter((u) => u !== 1) : [...r.userIds, 1] }
                ),
              }
        )
      ),
  };

  return (
    <div className="flex h-[630px] gap-3 overflow-hidden rounded-[34px] bg-canvas p-3 shadow-[0_30px_80px_rgb(8_40_47/.28)]">
      <div className="hidden w-[300px] shrink-0 rounded-[24px] bg-panel p-3 md:block" aria-hidden="true">
        <p className="px-3 pb-4 pt-3 font-display text-[26px] leading-none">گفت‌وگوها</p>
        {rows.map((r) => (
          <div key={r.name} className={`flex items-center gap-3 rounded-[22px] px-2.5 py-2.5 ${r.active ? 'bg-selected' : ''}`}>
            <Avatar avatar={r.avatar} name={r.name} seed={0} group={r.group} online={r.online} className="h-12 w-12" />
            <div className="min-w-0 flex-1">
              <p className="flex justify-between gap-2">
                <b className="truncate text-sm">{r.name}</b>
                <span className="shrink-0 text-xs text-muted">{r.at}</span>
              </p>
              <p className="mt-1 flex items-center justify-between gap-2">
                <span className={`truncate text-[13px] ${r.typing ? 'font-semibold text-accent' : 'text-muted'}`}>{r.text}</span>
                {r.unread && (
                  <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-coral text-xs font-bold text-coral-ink">{r.unread}</span>
                )}
              </p>
            </div>
          </div>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[24px] bg-panel">
        <div className="flex h-[68px] shrink-0 items-center gap-3 px-4">
          <Avatar avatar="g1" name="" seed={0} group className="h-11 w-11" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">تیم طراحی محصول</p>
            <p className="text-[13px] text-muted">۵ عضو، ۲ نفر آنلاین</p>
          </div>
          <span className="flex gap-4 text-muted" aria-hidden="true">
            <Link2 size={20} className="-rotate-45" />
            <Bell size={20} />
          </span>
        </div>
        <div className="chat-pattern flex min-h-0 flex-1 flex-col">
          <p className="mx-3 mt-2.5 flex h-10 shrink-0 items-center gap-3 truncate rounded-[18px] bg-panel/95 px-4 text-sm">
            <Pin size={17} className="shrink-0 text-coral" aria-hidden="true" />
            <span className="truncate">
              <b>سنجاق‌شده:</b> جلسه‌ی مرور طرح، چهارشنبه ساعت ۱۶
            </span>
          </p>
          <div className="flex min-h-0 flex-1 flex-col justify-end overflow-hidden px-4">
            {messages.map((m, i) => (
              <MessageBubble
                key={m.id}
                message={m}
                meId={1}
                group
                first={messages[i - 1]?.sender.id !== m.sender.id}
                last={messages[i + 1]?.sender.id !== m.sender.id}
                delivery={m.sender.id === 1 ? 'read' : undefined}
                handlers={handlers}
                actions={false}
              />
            ))}
          </div>
          <form onSubmit={send} className="mx-3 mb-3 flex items-center gap-1 rounded-full bg-panel p-1.5 shadow-md">
            <Smile size={21} className="mx-2.5 shrink-0 text-muted" aria-hidden="true" />
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={120}
              placeholder="همین‌جا امتحان کنید"
              aria-label="پیام آزمایشی"
              className="h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted"
            />
            <Paperclip size={20} className="mx-2 shrink-0 text-muted" aria-hidden="true" />
            <button className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-coral text-coral-ink" aria-label="ارسال پیام آزمایشی">
              <SendHorizontal size={20} className="rotate-180" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
