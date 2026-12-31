'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Field, PasswordField, safeNext } from '@/components/AuthFields';
import { Logo } from '@/components/Logo';
import SceneCard from '@/components/scene/SceneCard';
import { api, setToken } from '@/lib/api';

function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next');
  const [form, setForm] = useState({ inviteCode: params.get('code') ?? '', displayName: '', username: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { token } = await api.register(form);
      setToken(token);
      router.replace(safeNext(next));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <div className="mb-6 text-center">
        <Link href="/" aria-label="صفحه‌ی اصلی گذر">
          <Logo className="mx-auto" />
        </Link>
        <h1 className="mt-2 font-display text-[30px]">ساخت حساب جدید</h1>
        <p className="mt-1 text-[15px] text-muted">کدی را که دوستتان فرستاده وارد کنید.</p>
      </div>
      <form onSubmit={submit} className="space-y-5">
        <div className="relative rounded-[22px] bg-selected p-5 before:absolute before:-right-[11px] before:top-1/2 before:h-[22px] before:w-[22px] before:-translate-y-1/2 before:rounded-full before:bg-panel after:absolute after:-left-[11px] after:top-1/2 after:h-[22px] after:w-[22px] after:-translate-y-1/2 after:rounded-full after:bg-panel">
          <label htmlFor="invite" className="label">
            کد دعوت
          </label>
          <input
            id="invite"
            dir="ltr"
            required
            autoFocus={!form.inviteCode}
            autoComplete="off"
            spellCheck={false}
            value={form.inviteCode}
            onChange={(e) => setForm((f) => ({ ...f, inviteCode: e.target.value.toUpperCase() }))}
            placeholder="GZR-XXXX-XXXX"
            className="h-[60px] w-full rounded-[20px] border-2 border-dashed border-coral bg-panel text-center text-xl font-bold tracking-[.08em] outline-none placeholder:font-medium placeholder:text-muted/50 focus:border-solid"
          />
        </div>
        <Field label="نام نمایشی" value={form.displayName} onChange={set('displayName')} maxLength={40} placeholder="مثلاً سارا" autoComplete="name" />
        <Field
          label="نام کاربری"
          hint="حروف انگلیسی، عدد، نقطه و خط زیر"
          dir="ltr"
          required
          minLength={3}
          maxLength={30}
          pattern="[a-zA-Z0-9_.]+"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="sara.design"
          value={form.username}
          onChange={(e) => setForm((f) => ({ ...f, username: e.target.value.toLowerCase() }))}
        />
        <PasswordField
          label="رمز عبور"
          required
          minLength={6}
          autoComplete="new-password"
          placeholder="حداقل ۶ نویسه"
          value={form.password}
          onChange={set('password')}
        />
        {error && (
          <p role="alert" className="rounded-2xl bg-selected px-4 py-3 text-sm font-semibold text-accent">
            {error}
          </p>
        )}
        <button className="btn btn-primary h-[52px] w-full text-base" disabled={busy}>
          {busy ? 'در حال ساخت حساب…' : 'ساخت حساب'}
        </button>
      </form>
      <p className="mt-6 text-center text-[15px] text-muted">
        حساب دارید؟{' '}
        <Link className="font-bold text-accent" href={next ? `/auth/login?next=${encodeURIComponent(next)}` : '/auth/login'}>
          ورود
        </Link>
      </p>
    </>
  );
}

export default function RegisterPage() {
  return (
    <SceneCard>
      <Suspense>
        <RegisterForm />
      </Suspense>
    </SceneCard>
  );
}
