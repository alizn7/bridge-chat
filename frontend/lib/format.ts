import type { Conversation, Member, Message, MessagePreview, Person } from './types';

const DAY = 24 * 60 * 60 * 1000;
const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fa-IR-u-ca-persian', options);

const timeFormat = fmt({ hour: '2-digit', minute: '2-digit', hour12: false });
const weekdayFormat = fmt({ weekday: 'long' });
const dayFormat = fmt({ day: 'numeric', month: 'long' });
const fullDayFormat = fmt({ day: 'numeric', month: 'long', year: 'numeric' });
const dayNumberFormat = fmt({ day: 'numeric' });

export const num = (n: number) => n.toLocaleString('fa-IR');
export const faDigits = (s: string) => s.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysAgo = (d: Date) => Math.round((startOfDay(new Date()) - startOfDay(d)) / DAY);
const sameYear = (d: Date) => fmt({ year: 'numeric' }).format(d) === fmt({ year: 'numeric' }).format(new Date());

export const time = (iso: string) => timeFormat.format(new Date(iso));
export const shortDay = (iso: string) => dayFormat.format(new Date(iso));
export const dayNumber = (iso: string) => dayNumberFormat.format(new Date(iso));

export const listTime = (iso: string) => {
  const d = new Date(iso);
  const n = daysAgo(d);
  if (n <= 0) return timeFormat.format(d);
  if (n === 1) return 'دیروز';
  if (n < 7) return weekdayFormat.format(d);
  return (sameYear(d) ? dayFormat : fullDayFormat).format(d);
};

export const dayLabel = (iso: string) => {
  const n = daysAgo(new Date(iso));
  if (n <= 0) return 'امروز';
  return listTime(iso);
};

export const dateTime = (iso: string) => `${dayLabel(iso)}، ${time(iso)}`;

export const lastSeen = (iso: string | null) => {
  if (!iso) return 'آفلاین';
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'همین الان اینجا بود';
  if (minutes < 60) return `${num(minutes)} دقیقه پیش اینجا بود`;
  const n = daysAgo(new Date(iso));
  if (n <= 1) return `آخرین بازدید ${n === 1 ? 'دیروز ' : ''}${time(iso)}`;
  return `آخرین بازدید ${listTime(iso)}`;
};

export const duration = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds));
  return faDigits(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
};

export const fileSize = (bytes: number) => {
  if (bytes < 1024 * 1024) return `${num(Math.max(1, Math.round(bytes / 1024)))} کیلوبایت`;
  return `${(bytes / 1024 / 1024).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} مگابایت`;
};

export const personName = (p: Pick<Person, 'displayName' | 'username'>) => p.displayName || p.username;

export const peerOf = (c: Conversation, meId: number): Member | undefined =>
  c.isGroup ? undefined : c.members.find((m) => m.id !== meId);

export const conversationName = (c: Conversation, meId: number) => {
  if (c.isGroup) return c.name || 'گروه';
  const peer = peerOf(c, meId);
  return peer ? personName(peer) : 'کاربر';
};

export const systemText = (content: string, actor: string) =>
  ({
    group_created: `${actor} گروه را ساخت`,
    joined: `${actor} به گروه پیوست`,
    left: `${actor} از گروه رفت`,
    removed: `${actor} از گروه حذف شد`,
  })[content] ?? content;

export const messageSummary = (m: {
  type: Message['type'];
  content: string;
  deleted?: boolean;
  deletedAt?: string | null;
  attachment?: { name: string } | null;
}) => {
  if (m.deleted || m.deletedAt) return 'این پیام حذف شد';
  if (m.type === 'image') return m.content || 'تصویر';
  if (m.type === 'voice') return 'پیام صوتی';
  if (m.type === 'file') return m.content || m.attachment?.name || 'فایل';
  return m.content;
};

export const previewText = (m: MessagePreview, meId: number, isGroup: boolean) => {
  if (m.type === 'system') return systemText(m.content, personName(m.sender));
  const body = messageSummary(m);
  if (m.sender.id === meId) return `شما: ${body}`;
  return isGroup ? `${personName(m.sender)}: ${body}` : body;
};
