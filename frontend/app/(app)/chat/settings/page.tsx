'use client';

import { Copy, LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { PasswordField } from '@/components/AuthFields';
import Avatar from '@/components/Avatar';
import EmblemPicker from '@/components/chat/EmblemPicker';
import { reportError } from '@/components/chat/ChatProvider';
import { useSession } from '@/components/SessionProvider';
import Ticket, { stubButton } from '@/components/Ticket';
import { ConfirmModal, Modal, Segments, Skeleton, Switch, copyWithToast, type Confirmation } from '@/components/ui';
import { api, setToken } from '@/lib/api';
import { num, personName } from '@/lib/format';
import { isSilent, notificationState, setSilent } from '@/lib/notify';
import { getSocket } from '@/lib/socket';
import { getTheme, setTheme, type Theme } from '@/lib/theme';
import type { InviteCode, Me } from '@/lib/types';

function PasswordModal({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const { token } = await api.changePassword(current, next, getSocket().id);
      setToken(token);
      toast.success('رمز عوض شد. دستگاه‌های دیگر از حساب خارج شدند');
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
  };
  return (
    <Modal title="تغییر رمز عبور" onClose={onClose}>
      <form onSubmit={submit} className="space-y-5">
        <PasswordField label="رمز فعلی" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        <PasswordField label="رمز تازه" required minLength={6} placeholder="حداقل ۶ نویسه" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        {error && (
          <p role="alert" className="text-sm font-semibold text-accent">
            {error}
          </p>
        )}
        <button className="btn btn-primary w-full">تغییر رمز</button>
      </form>
    </Modal>
  );
}

export default function SettingsPage() {
  const { me, setMe, logout } = useSession();
  const [name, setName] = useState(me.displayName ?? '');
  const [theme, setThemeState] = useState<Theme>('system');
  const [silent, setSilentState] = useState(false);
  const [permission, setPermission] = useState<ReturnType<typeof notificationState>>('default');
  const [invite, setInvite] = useState<InviteCode | null | undefined>(undefined);
  const [picking, setPicking] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [ask, setAsk] = useState<Confirmation | null>(null);

  useEffect(() => {
    setThemeState(getTheme());
    setSilentState(isSilent());
    setPermission(notificationState());
    const sync = () => setThemeState(getTheme());
    window.addEventListener('gozar:theme', sync);
    api
      .myInvite()
      .then((r) => setInvite(r.invite))
      .catch(() => setInvite(null));
    return () => window.removeEventListener('gozar:theme', sync);
  }, []);

  const save = async (body: Partial<Pick<Me, 'displayName' | 'avatar' | 'allowSearch'>>, done?: string) => {
    try {
      setMe((await api.updateMe(body)).user);
      if (done) toast.success(done);
      return true;
    } catch (e) {
      reportError(e);
      return false;
    }
  };

  const dirty = name.trim() !== (me.displayName ?? '');
  const full = Boolean(invite && invite.usedCount >= invite.maxUses);

  return (
    <div className="page">
      <h1 className="page-title mb-6 sm:mb-9">تنظیمات</h1>

      <div className="flex items-center gap-5 rounded-card bg-gradient-to-l from-[#1f6069] to-[#ea8765] p-5 text-white sm:p-[26px]">
        <button onClick={() => setPicking(true)} className="group relative rounded-full ring-[5px] ring-white/35" aria-label="تغییر تصویر">
          <Avatar avatar={me.avatar} name={personName(me)} seed={me.id} className="block h-20 w-20 sm:h-[94px] sm:w-[94px]" />
          <span className="absolute inset-x-0 bottom-0 grid h-1/3 place-items-center rounded-b-full bg-black/45 text-xs font-bold opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
            تغییر
          </span>
        </button>
        <div className="min-w-0">
          <p className="truncate font-display text-[30px] leading-tight">{personName(me)}</p>
          <p className="truncate text-start" dir="ltr">
            @{me.username}
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card" aria-labelledby="account-title">
          <h2 id="account-title" className="mb-6 text-[19px] font-bold">
            حساب و حریم خصوصی
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void save({ displayName: name.trim() }, 'نام نمایشی ذخیره شد');
            }}
          >
            <label className="label" htmlFor="display-name">
              نام نمایشی
            </label>
            <div className="flex gap-2">
              <input id="display-name" className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
              {dirty && <button className="btn btn-primary h-[52px]">ذخیره</button>}
            </div>
          </form>
          <div className="mt-7 space-y-7">
            <Switch
              label="پیدا شدن در جست‌وجو"
              hint="دیگران با نام کاربری شما را پیدا کنند"
              checked={me.allowSearch}
              onChange={(on) => void save({ allowSearch: on })}
            />
            <Switch
              label="بی‌صدا کردن اعلان‌ها"
              hint="پیام‌ها می‌رسند، اما صدا ندارند"
              checked={silent}
              onChange={(on) => {
                setSilent(on);
                setSilentState(on);
              }}
            />
          </div>
          <div className="mt-7 flex flex-wrap gap-2.5">
            <button className="btn btn-soft" onClick={() => setChangingPassword(true)}>
              تغییر رمز عبور
            </button>
            <button
              className="btn btn-danger md:hidden"
              onClick={() =>
                setAsk({ title: 'خروج از حساب', body: 'برای ورود دوباره به رمز عبور نیاز دارید.', action: 'خروج', run: logout })
              }
            >
              <LogOut size={17} />
              خروج
            </button>
          </div>
        </section>

        <section className="card" aria-labelledby="look-title">
          <h2 id="look-title" className="mb-4 text-[19px] font-bold">
            ظاهر برنامه
          </h2>
          <Segments
            label="ظاهر برنامه"
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'light', label: 'روشن' },
              { value: 'dark', label: 'تیره' },
              { value: 'system', label: 'مثل سیستم' },
            ]}
          />

          <h2 className="mb-4 mt-7 text-[19px] font-bold">کد دعوت من</h2>
          {invite === undefined ? (
            <Skeleton className="h-[104px] rounded-[20px]" />
          ) : invite && !full ? (
            <div className="[&>div]:min-h-[104px]">
              <Ticket
                stub={
                  <button className={stubButton} aria-label="کپی کد دعوت" onClick={() => copyWithToast(invite.code, 'کد دعوت کپی شد')}>
                    <Copy size={21} />
                  </button>
                }
              >
                <p className="text-start text-xl font-bold tracking-wide sm:text-2xl">
                  <bdi dir="ltr">{invite.code}</bdi>
                </p>
                <p className="mt-2 text-sm text-muted">
                  {num(invite.usedCount)} از {num(invite.maxUses)} نفر استفاده کرده‌اند
                </p>
              </Ticket>
            </div>
          ) : (
            <div className="rounded-[20px] bg-field p-5">
              <p className="mb-4 leading-7 text-muted">
                {full ? 'همه‌ی جاهای کد قبلی پر شده است.' : 'با یک کد می‌توانید پنج نفر را به گذر بیاورید.'}
              </p>
              <button
                className="btn btn-primary"
                onClick={() =>
                  api
                    .createMyInvite()
                    .then((r) => setInvite(r.invite))
                    .catch(reportError)
                }
              >
                {full ? 'ساخت کد تازه' : 'ساخت کد دعوت'}
              </button>
            </div>
          )}

          <h2 className="mb-2 mt-7 text-[19px] font-bold">اعلان مرورگر</h2>
          {permission === 'granted' && <p className="text-sm leading-7 text-muted">روشن است. وقتی گذر در پس‌زمینه باز باشد، پیام تازه را خبر می‌دهد.</p>}
          {permission === 'denied' && <p className="text-sm leading-7 text-muted">در مرورگر بسته شده است. از تنظیمات سایت در مرورگر اجازه بدهید.</p>}
          {permission === 'unsupported' && <p className="text-sm leading-7 text-muted">اعلان فقط روی HTTPS و در مرورگرهای پشتیبان کار می‌کند.</p>}
          {permission === 'default' && (
            <>
              <p className="mb-3 text-sm leading-7 text-muted">وقتی گذر در پس‌زمینه باز است، پیام تازه را خبر بدهد.</p>
              <button className="btn btn-soft" onClick={() => Notification.requestPermission().then(setPermission)}>
                روشن کردن اعلان
              </button>
            </>
          )}
        </section>
      </div>

      {picking && (
        <Modal title="انتخاب تصویر" onClose={() => setPicking(false)}>
          <EmblemPicker label="تصویر" value={me.avatar} onChange={(avatar) => void save({ avatar }).then((ok) => ok && setPicking(false))} />
          {me.avatar && (
            <button className="btn btn-soft mt-5" onClick={() => void save({ avatar: null }).then((ok) => ok && setPicking(false))}>
              حرف اول نام
            </button>
          )}
        </Modal>
      )}
      {changingPassword && <PasswordModal onClose={() => setChangingPassword(false)} />}
      {ask && <ConfirmModal ask={ask} onClose={() => setAsk(null)} />}
    </div>
  );
}
