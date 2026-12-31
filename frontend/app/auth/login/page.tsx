'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Field, PasswordField, safeNext } from '@/components/AuthFields';
import { Logo } from '@/components/Logo';
import SceneCard from '@/components/scene/SceneCard';
import { api, setToken } from '@/lib/api';

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get('next');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { token } = await api.login({ username, password });
      setToken(token);
      router.replace(safeNext(next));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <div className="mb-7 text-center">
        <Link href="/" aria-label="صفحه‌ی اصلی گذر">
          <Logo className="mx-auto" />
        </Link>
        <h1 className="mt-3 font-display text-[30px]">خوش برگشتید</h1>
      </div>
      <form onSubmit={submit} className="space-y-5">
        <Field
          label="نام کاربری"
          dir="ltr"
          autoFocus
          required
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <PasswordField
          label="رمز عبور"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && (
          <p role="alert" className="rounded-2xl bg-selected px-4 py-3 text-sm font-semibold text-accent">
            {error}
          </p>
        )}
        <button className="btn btn-primary h-[52px] w-full text-base" disabled={busy}>
          {busy ? 'در حال ورود…' : 'ورود'}
        </button>
      </form>
      <p className="mt-7 text-center text-[15px] text-muted">
        کد دعوت دارید؟{' '}
        <Link className="font-bold text-accent" href={next ? `/auth/register?next=${encodeURIComponent(next)}` : '/auth/register'}>
          ساخت حساب
        </Link>
      </p>
    </>
  );
}

export default function LoginPage() {
  return (
    <SceneCard>
      <Suspense>
        <LoginForm />
      </Suspense>
    </SceneCard>
  );
}
