'use client';

import { AlertCircle, Check, CheckCheck, Clock3, Download, FileText, MoreHorizontal, Reply, SmilePlus } from 'lucide-react';
import { memo, useRef } from 'react';
import Avatar from '@/components/Avatar';
import { fileUrl } from '@/lib/api';
import { fileSize, messageSummary, num, personName, systemText, time } from '@/lib/format';
import type { Message } from '@/lib/types';
import VoicePlayer from './VoicePlayer';

export type Delivery = 'waiting' | 'sent' | 'read' | 'failed';

export interface BubbleHandlers {
  onMenu: (message: Message, x: number, y: number) => void;
  onReply: (message: Message) => void;
  onReact: (message: Message, emoji: string) => void;
  onJump: (id: number) => void;
  onImage: (message: Message) => void;
}

interface Props {
  message: Message;
  meId: number;
  group: boolean;
  first: boolean;
  last: boolean;
  delivery?: Delivery;
  handlers?: BubbleHandlers;
  preview?: React.ReactNode;
  flash?: boolean;
  actions?: boolean;
}

const URL_PATTERN = /(https?:\/\/[^\s<>"']+)/g;

function RichText({ text }: { text: string }) {
  return text.split(URL_PATTERN).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer nofollow" className="break-all underline underline-offset-4" dir="ltr">
        {part}
      </a>
    ) : (
      part
    )
  );
}

export function Ticks({ delivery }: { delivery: Delivery }) {
  const icon = {
    waiting: <Clock3 size={14} aria-label="در صف ارسال" />,
    sent: <Check size={16} aria-label="فرستاده شد" />,
    read: <CheckCheck size={16} aria-label="خوانده شد" />,
    failed: <AlertCircle size={15} aria-label="فرستاده نشد" />,
  };
  return icon[delivery];
}

function MessageBubble({ message: m, meId, group, first, last, delivery, handlers, preview, flash, actions = true }: Props) {
  const press = useRef<ReturnType<typeof setTimeout> | null>(null);
  const own = m.sender.id === meId;
  const name = personName(m.sender);

  if (m.type === 'system') {
    return (
      <p className="mx-auto my-3 w-fit rounded-full bg-panel/80 px-4 py-1.5 text-center text-[13px] text-muted">
        {systemText(m.content, own ? 'شما' : name)}
      </p>
    );
  }

  const interactive = actions && handlers && !m.deletedAt;
  const image = m.attachment?.kind === 'image' ? m.attachment : null;
  const side = group && !own;
  const cancelPress = () => {
    if (press.current) clearTimeout(press.current);
  };

  return (
    <div
      id={m.id > 0 ? `m-${m.id}` : undefined}
      className={`group/row flex items-end gap-2.5 rounded-2xl ${own ? 'flex-row-reverse' : ''} ${last ? 'mb-4' : 'mb-1.5'} ${flash ? 'animate-flash' : ''}`}
    >
      {side &&
        (last ? (
          <Avatar avatar={m.sender.avatar} name={name} seed={m.sender.id} className="h-9 w-9" />
        ) : (
          <span className="w-9 shrink-0" />
        ))}

      <div
        onContextMenu={(e) => {
          if (!interactive || (e.target as HTMLElement).closest('a')) return;
          e.preventDefault();
          handlers.onMenu(m, e.clientX, e.clientY);
        }}
        onTouchStart={(e) => {
          if (!interactive) return;
          const { clientX, clientY } = e.touches[0];
          press.current = setTimeout(() => handlers.onMenu(m, clientX, clientY), 480);
        }}
        onTouchMove={cancelPress}
        onTouchEnd={cancelPress}
        className={`relative rounded-[20px] px-4 py-3 ${
          image ? 'w-[min(280px,78%)]' : 'max-w-[min(520px,82%)] md:max-w-[min(520px,74%)]'
        } ${
          own
            ? `bg-own text-own-ink ${last ? 'rounded-bl-[5px]' : ''}`
            : `bg-bubble text-ink shadow-[0_1px_2px_rgb(8_40_47/.07)] ${last ? 'rounded-br-[5px]' : ''}`
        }`}
      >
        {side && first && <p className="mb-1 text-sm font-bold text-accent">{name}</p>}

        {m.replyTo && (
          <button
            type="button"
            onClick={() => handlers?.onJump(m.replyTo!.id)}
            className={`mb-2 block w-full rounded-xl border-s-4 border-amber px-3 py-1.5 text-start text-sm ${
              own ? 'bg-white/10 dark:bg-black/10' : 'bg-field'
            }`}
          >
            <span className="block font-bold">{m.replyTo.sender.id === meId ? 'شما' : personName(m.replyTo.sender)}</span>
            <span className="line-clamp-1 opacity-85">{messageSummary(m.replyTo)}</span>
          </button>
        )}

        {m.deletedAt ? (
          <p className="text-[15px] italic opacity-70">این پیام حذف شد</p>
        ) : (
          <>
            {preview && <div className="-mx-2.5 mb-2 overflow-hidden rounded-[18px]">{preview}</div>}
            {image && (
              <button
                type="button"
                onClick={() => handlers?.onImage(m)}
                className="-mx-2.5 mb-2 block w-[calc(100%+20px)] overflow-hidden rounded-[18px] bg-field"
                style={{ aspectRatio: image.width && image.height ? Math.max(0.6, Math.min(2.2, image.width / image.height)) : 1.5 }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={fileUrl(image.id)} alt={m.content || image.name} loading="lazy" className="h-full w-full object-cover" />
              </button>
            )}
            {m.attachment?.kind === 'voice' && (
              <VoicePlayer src={fileUrl(m.attachment.id)} seconds={m.attachment.duration ?? 0} seed={m.id} own={own} />
            )}
            {m.attachment?.kind === 'file' && (
              <a
                href={fileUrl(m.attachment.id)}
                download={m.attachment.name}
                className={`mb-1.5 flex items-center gap-3 rounded-2xl p-2.5 pe-4 ${own ? 'bg-white/10 dark:bg-black/10' : 'bg-field'}`}
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber text-[#08282f]">
                  <FileText size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <bdi className="block truncate text-sm font-bold">{m.attachment.name}</bdi>
                  <span className="text-xs opacity-75">{fileSize(m.attachment.size)}</span>
                </span>
                <Download size={18} className="shrink-0 opacity-75" aria-label="دانلود" />
              </a>
            )}
            {m.content && (
              <p className="whitespace-pre-wrap text-[15.5px] leading-7 [overflow-wrap:anywhere]" dir="auto">
                <RichText text={m.content} />
              </p>
            )}
          </>
        )}

        {m.reactions.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {m.reactions.map((r) => {
              const chosen = r.userIds.includes(meId);
              return (
                <button
                  key={r.emoji}
                  type="button"
                  aria-pressed={chosen}
                  aria-label={`${r.emoji} ${num(r.userIds.length)} نفر`}
                  onClick={() => handlers?.onReact(m, r.emoji)}
                  className={`flex h-[26px] items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold ${
                    own ? 'bg-white/15 dark:bg-black/10' : 'bg-field'
                  } ${chosen ? 'ring-[1.5px] ring-amber' : ''}`}
                >
                  <span className="text-[15px] leading-none">{r.emoji}</span>
                  {num(r.userIds.length)}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-1 flex items-center justify-end gap-1.5 text-xs opacity-70">
          {m.editedAt && !m.deletedAt && <span>ویرایش‌شده</span>}
          <time dateTime={m.createdAt}>{time(m.createdAt)}</time>
          {own && delivery && !m.deletedAt && <Ticks delivery={delivery} />}
        </div>
      </div>

      {interactive && (
        <div className="hidden items-center self-center opacity-0 transition focus-within:opacity-100 group-hover/row:opacity-100 md:flex">
          {[
            { label: 'پاسخ', icon: Reply, run: () => handlers.onReply(m) },
            {
              label: 'واکنش',
              icon: SmilePlus,
              run: (e: React.MouseEvent) => handlers.onMenu(m, e.clientX, e.clientY),
            },
            {
              label: 'کارهای دیگر',
              icon: MoreHorizontal,
              run: (e: React.MouseEvent) => handlers.onMenu(m, e.clientX, e.clientY),
            },
          ].map(({ label, icon: Icon, run }) => (
            <button
              key={label}
              aria-label={label}
              title={label}
              onClick={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                run({ ...e, clientX: e.clientX || box.left, clientY: e.clientY || box.bottom });
              }}
              className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-panel hover:text-ink"
            >
              <Icon size={17} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default memo(MessageBubble);
