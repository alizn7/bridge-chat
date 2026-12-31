'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useId, useState } from 'react';

export function Field({
  label,
  hint,
  ...props
}: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className="input" {...props} />
      {hint && (
        <p id={`${id}-hint`} className="mt-2 text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function PasswordField({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        <input id={id} type={visible ? 'text' : 'password'} dir="auto" className="input pl-14 placeholder:text-right" {...props} />
        <button
          type="button"
          className="icon-btn absolute left-1.5 top-1 "
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'پنهان کردن رمز' : 'نمایش رمز'}
        >
          {visible ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
    </div>
  );
}

// Only paths inside the app are accepted, so a crafted link cannot send someone elsewhere after login.
export const safeNext = (value: string | null) => (value && /^\/(?![/\\])/.test(value) ? value : '/chat');
