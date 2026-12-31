import { Ban, KeyRound, LockKeyhole, LogIn, Shield, Ticket, UserMinus, Users, type LucideIcon } from 'lucide-react';
import type { LogEntry } from './types';

export const logGroups = [
  { value: '', label: 'همه' },
  { value: 'login', label: 'ورود' },
  { value: 'failed', label: 'ورود ناموفق' },
  { value: 'invite', label: 'دعوت' },
  { value: 'group', label: 'گروه' },
  { value: 'role', label: 'نقش' },
  { value: 'account', label: 'حساب' },
];

interface LogView {
  icon: LucideIcon;
  tag: string;
  text: string;
  alert?: boolean;
}

export const describeLog = (log: LogEntry): LogView => {
  const { meta } = log;
  const target = log.targetName ?? 'یک کاربر';
  const code = String(meta.code ?? meta.inviteCode ?? '');
  const group = String(meta.group ?? meta.groupName ?? '');
  const views: Record<string, LogView> = {
    LOGIN: { icon: LogIn, tag: 'ورود', text: 'وارد حساب شد' },
    LOGIN_FAILED: { icon: LockKeyhole, tag: 'ورود ناموفق', text: 'رمز یا نام کاربری نادرست', alert: true },
    REGISTER: { icon: Ticket, tag: 'دعوت', text: `با کد ${code} ثبت‌نام کرد` },
    INVITE_CREATED: { icon: Ticket, tag: 'دعوت', text: `کد ${code} را ساخت` },
    INVITE_TOGGLED: { icon: Ticket, tag: 'دعوت', text: `کد ${code} را ${meta.isActive ? 'فعال' : 'غیرفعال'} کرد` },
    INVITE_DELETED: { icon: Ticket, tag: 'دعوت', text: `کد ${code} را حذف کرد` },
    GROUP_CREATED: { icon: Users, tag: 'گروه', text: `گروه «${group}» را ساخت` },
    GROUP_JOINED: { icon: Users, tag: 'گروه', text: group ? `به گروه «${group}» پیوست` : 'به یک گروه پیوست' },
    GROUP_LEFT: { icon: UserMinus, tag: 'گروه', text: 'از یک گروه خارج شد' },
    GROUP_MEMBER_REMOVED: { icon: UserMinus, tag: 'گروه', text: `${target} را از گروه حذف کرد` },
    ROLE_CHANGED: {
      icon: Shield,
      tag: 'نقش',
      text: `نقش ${target} را به ${(meta.to ?? meta.newRole) === 'ADMIN' ? 'ادمین' : 'کاربر'} تغییر داد`,
    },
    USER_ACTIVATED: { icon: Shield, tag: 'حساب', text: `حساب ${target} را فعال کرد` },
    USER_DEACTIVATED: { icon: Ban, tag: 'حساب', text: `حساب ${target} را غیرفعال کرد`, alert: true },
    USER_DELETED: { icon: Ban, tag: 'حساب', text: `حساب ${target} را حذف کرد`, alert: true },
    PASSWORD_CHANGED: { icon: KeyRound, tag: 'حساب', text: 'رمز عبورش را عوض کرد' },
    PASSWORD_RESET: { icon: KeyRound, tag: 'حساب', text: `رمز عبور ${target} را عوض کرد`, alert: true },
  };
  return views[log.action] ?? { icon: Users, tag: 'رویداد', text: log.action };
};
