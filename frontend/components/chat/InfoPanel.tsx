'use client';

import { ArrowRight, Copy, LogOut, Pencil, RefreshCw, UserMinus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import Avatar, { groupAvatars } from '@/components/Avatar';
import { useSession } from '@/components/SessionProvider';
import { ConfirmModal, Modal, copyWithToast, type Confirmation } from '@/components/ui';
import { api, fileUrl } from '@/lib/api';
import { conversationName, lastSeen, num, peerOf, personName } from '@/lib/format';
import type { Conversation } from '@/lib/types';
import { reportError, useChat } from './ChatProvider';
import EmblemPicker from './EmblemPicker';

export const inviteUrl = (link: string) => `${window.location.origin}/join/${link}`;

function EditGroupModal({ conversation, onClose }: { conversation: Conversation; onClose: () => void }) {
  const { put } = useChat();
  const [name, setName] = useState(conversation.name ?? '');
  const [avatar, setAvatar] = useState(conversation.avatar ?? groupAvatars[conversation.id % groupAvatars.length]);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      put((await api.updateGroup(conversation.id, { name: name.trim(), avatar })).conversation);
      onClose();
    } catch (error) {
      reportError(error);
    }
  };
  return (
    <Modal title="ویرایش گروه" onClose={onClose}>
      <form onSubmit={save} className="space-y-5">
        <div>
          <label className="label" htmlFor="edit-group-name">
            نام گروه
          </label>
          <input id="edit-group-name" className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </div>
        <EmblemPicker label="نشان گروه" group value={avatar} onChange={setAvatar} />
        <button className="btn btn-primary w-full" disabled={name.trim().length < 2}>
          ذخیره
        </button>
      </form>
    </Modal>
  );
}

export default function InfoPanel({
  conversation: c,
  onBack,
  onImage,
}: {
  conversation: Conversation;
  onBack: () => void;
  onImage: (image: { id: string; name: string }) => void;
}) {
  const { me } = useSession();
  const { put } = useChat();
  const router = useRouter();
  const [media, setMedia] = useState<Array<{ id: string; name: string }>>([]);
  const [allMedia, setAllMedia] = useState(false);
  const [editing, setEditing] = useState(false);
  const [ask, setAsk] = useState<Confirmation | null>(null);
  const peer = peerOf(c, me.id);
  const name = conversationName(c, me.id);
  const isOwner = c.isGroup && c.role === 'OWNER';
  const members = [...c.members].sort((a, b) => Number(b.role === 'OWNER') - Number(a.role === 'OWNER'));

  useEffect(() => {
    let stale = false;
    api
      .media(c.id)
      .then((r) => !stale && setMedia(r.media))
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [c.id, c.lastMessage?.id, c.lastMessage?.deletedAt]);

  const shown = allMedia ? media : media.slice(0, 6);

  return (
    <aside aria-label="مشخصات گفت‌وگو" className="flex h-full flex-col overflow-y-auto bg-panel px-5 pb-6 pt-6 xl:rounded-panel">
      <button onClick={onBack} className="icon-btn -mr-2 -mt-2 xl:hidden" aria-label="برگشت به پیام‌ها">
        <ArrowRight size={22} />
      </button>
      <div className="text-center">
        <Avatar
          avatar={c.isGroup ? c.avatar : peer?.avatar}
          name={name}
          seed={c.isGroup ? c.id : (peer?.id ?? 0)}
          group={c.isGroup}
          className="h-[116px] w-[116px]"
        />
        <h2 className="mt-3 flex items-center justify-center gap-1 font-display text-[26px] leading-tight">
          <span className="[overflow-wrap:anywhere]">{name}</span>
          {isOwner && (
            <button className="icon-btn -ml-4 h-9 w-9" onClick={() => setEditing(true)} aria-label="ویرایش گروه" title="ویرایش گروه">
              <Pencil size={16} />
            </button>
          )}
        </h2>
        <p className="mt-1.5 text-[15px] text-muted">
          {c.isGroup ? `گروه، ${num(c.members.length)} عضو` : peer?.online ? 'آنلاین' : lastSeen(peer?.lastSeenAt ?? null)}
        </p>
        {peer && (
          <button
            className="mt-1 text-sm text-muted hover:text-ink"
            dir="ltr"
            onClick={() => copyWithToast(`@${peer.username}`, 'نام کاربری کپی شد')}
          >
            @{peer.username}
          </button>
        )}
      </div>

      {c.isGroup && c.inviteLink && (
        <section className="mt-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold">لینک دعوت</h3>
            {isOwner && (
              <button
                className="icon-btn -my-2 h-9 w-9"
                aria-label="عوض کردن لینک دعوت"
                title="عوض کردن لینک"
                onClick={() =>
                  setAsk({
                    title: 'لینک تازه بسازیم؟',
                    body: 'لینک فعلی دیگر کار نمی‌کند. اعضای کنونی در گروه می‌مانند.',
                    action: 'ساخت لینک تازه',
                    run: async () => {
                      put((await api.rotateInvite(c.id)).conversation);
                      toast.success('لینک تازه آماده است');
                    },
                  })
                }
              >
                <RefreshCw size={16} />
              </button>
            )}
          </div>
          <button
            onClick={() => copyWithToast(inviteUrl(c.inviteLink!), 'لینک دعوت کپی شد')}
            className="flex h-[54px] w-full items-center gap-3 rounded-[20px] bg-field px-4 text-sm"
            aria-label="کپی لینک دعوت"
          >
            <span className="min-w-0 flex-1 truncate text-left" dir="ltr">
              {inviteUrl(c.inviteLink).replace(/^https?:\/\//, '')}
            </span>
            <Copy size={20} className="shrink-0 text-muted" />
          </button>
        </section>
      )}

      {media.length > 0 && (
        <section className="mt-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold">تصویرها</h3>
            {media.length > 6 && (
              <button className="text-sm font-semibold text-accent" onClick={() => setAllMedia((v) => !v)}>
                {allMedia ? 'کمتر' : `همه (${num(media.length)})`}
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {shown.map((m) => (
              <button key={m.id} onClick={() => onImage(m)} className="aspect-[3/2] overflow-hidden rounded-2xl bg-field" aria-label={`تصویر ${m.name}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={fileUrl(m.id)} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </section>
      )}

      {c.isGroup && (
        <section className="mt-7">
          <h3 className="mb-2 font-bold">اعضا</h3>
          <ul>
            {members.map((m) => (
              <li key={m.id} className="group/member flex items-center gap-3 py-2">
                <Avatar avatar={m.avatar} name={personName(m)} seed={m.id} online={m.online} className="h-10 w-10" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold">{m.id === me.id ? 'شما' : personName(m)}</span>
                  <span className="block truncate text-start text-[13px] text-muted">
                    <bdi dir="ltr">@{m.username}</bdi>
                  </span>
                </span>
                {m.role === 'OWNER' && <span className="chip">سازنده</span>}
                {isOwner && m.id !== me.id && (
                  <button
                    className="icon-btn h-9 w-9 xl:opacity-0 xl:focus:opacity-100 xl:group-hover/member:opacity-100"
                    aria-label={`حذف ${personName(m)} از گروه`}
                    title="حذف از گروه"
                    onClick={() =>
                      setAsk({
                        title: `حذف ${personName(m)}`,
                        body: 'این عضو دیگر پیام‌های گروه را نمی‌بیند. با لینک دعوت می‌تواند برگردد.',
                        action: 'حذف از گروه',
                        run: () => api.removeMember(c.id, m.id),
                      })
                    }
                  >
                    <UserMinus size={17} />
                  </button>
                )}
              </li>
            ))}
          </ul>
          <button
            className="mt-5 flex items-center gap-2.5 text-[15px] font-bold text-accent"
            onClick={() =>
              setAsk({
                title: 'خروج از گروه',
                body: `دیگر پیام‌های «${name}» را نمی‌بینید.`,
                action: 'خروج از گروه',
                run: async () => {
                  await api.removeMember(c.id, me.id);
                  router.replace('/chat');
                },
              })
            }
          >
            <LogOut size={18} />
            خروج از گروه
          </button>
        </section>
      )}

      {editing && <EditGroupModal conversation={c} onClose={() => setEditing(false)} />}
      {ask && <ConfirmModal ask={ask} onClose={() => setAsk(null)} />}
    </aside>
  );
}
