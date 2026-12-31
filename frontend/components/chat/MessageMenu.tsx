'use client';

import { Copy, Pencil, Pin, PinOff, Reply, Trash2 } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Message } from '@/lib/types';

export const REACTIONS = ['👍', '❤️', '😂', '😍', '👏', '🔥', '😮', '😢'];
const EDIT_WINDOW = 48 * 60 * 60 * 1000;

export interface MenuTarget {
  message: Message;
  x: number;
  y: number;
}

export default function MessageMenu({
  target,
  meId,
  canPin,
  canModerate,
  pinned,
  onClose,
  onReact,
  onReply,
  onCopy,
  onEdit,
  onPin,
  onDelete,
}: {
  target: MenuTarget;
  meId: number;
  canPin: boolean;
  canModerate: boolean;
  pinned: boolean;
  onClose: () => void;
  onReact: (m: Message, emoji: string) => void;
  onReply: (m: Message) => void;
  onCopy: (m: Message) => void;
  onEdit: (m: Message) => void;
  onPin: (m: Message, pin: boolean) => void;
  onDelete: (m: Message) => void;
}) {
  const { message: m } = target;
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ left: target.x, top: target.y, ready: false });
  const own = m.sender.id === meId;
  const editable = own && m.type !== 'voice' && Date.now() - new Date(m.createdAt).getTime() < EDIT_WINDOW;

  useLayoutEffect(() => {
    const box = ref.current!.getBoundingClientRect();
    setPlace({
      left: Math.max(10, Math.min(target.x - box.width / 2, window.innerWidth - box.width - 10)),
      top: Math.max(10, Math.min(target.y + 8, window.innerHeight - box.height - 10)),
      ready: true,
    });
    ref.current!.querySelector('button')?.focus({ preventScroll: true });
  }, [target]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    return () => previous?.focus?.({ preventScroll: true });
  }, []);

  const act = (fn: () => void) => () => {
    onClose();
    fn();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') return onClose();
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const buttons = [...ref.current!.querySelectorAll('button')];
    const step = e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? 1 : -1;
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(at + step + buttons.length) % buttons.length].focus();
  };

  const entries = [
    { label: 'پاسخ', icon: Reply, run: () => onReply(m), show: true },
    { label: 'کپی متن', icon: Copy, run: () => onCopy(m), show: Boolean(m.content) },
    { label: 'ویرایش', icon: Pencil, run: () => onEdit(m), show: editable },
    { label: pinned ? 'برداشتن سنجاق' : 'سنجاق کردن', icon: pinned ? PinOff : Pin, run: () => onPin(m, !pinned), show: canPin },
    { label: 'حذف برای همه', icon: Trash2, run: () => onDelete(m), show: own || canModerate, danger: true },
  ];

  return (
    <div
      className="fixed inset-0 z-40"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        ref={ref}
        role="menu"
        aria-label="کارهای پیام"
        onKeyDown={onKeyDown}
        className={`absolute w-[312px] max-w-[calc(100vw-20px)] rounded-3xl bg-panel p-2 text-ink shadow-[0_12px_44px_rgb(4_26_31/.3)] ${place.ready ? 'animate-rise' : 'invisible'}`}
        style={{ left: place.left, top: place.top }}
      >
        <div className="mb-1 flex justify-between border-b-2 border-line px-1 pb-2">
          {REACTIONS.map((emoji) => {
            const chosen = m.reactions.some((r) => r.emoji === emoji && r.userIds.includes(meId));
            return (
              <button
                key={emoji}
                role="menuitemcheckbox"
                aria-checked={chosen}
                aria-label={`واکنش ${emoji}`}
                onClick={act(() => onReact(m, emoji))}
                className={`grid h-9 w-9 place-items-center rounded-full text-xl transition hover:scale-110 ${chosen ? 'bg-selected' : ''}`}
              >
                {emoji}
              </button>
            );
          })}
        </div>
        {entries
          .filter((e) => e.show)
          .map(({ label, icon: Icon, run, danger }) => (
            <button
              key={label}
              role="menuitem"
              onClick={act(run)}
              className={`flex h-11 w-full items-center gap-3 rounded-2xl px-3.5 text-[15px] font-semibold transition hover:bg-field focus-visible:bg-field ${danger ? 'text-accent' : ''}`}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
      </div>
    </div>
  );
}
