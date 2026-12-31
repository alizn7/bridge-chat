'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { copyText } from '@/lib/browser';
import { toast } from 'sonner';

export function Modal({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => e.target === ref.current && onClose()}
      className={`m-auto max-h-[min(680px,calc(100dvh-24px))] w-[calc(100vw-24px)] ${wide ? 'max-w-xl' : 'max-w-md'} animate-rise overflow-hidden rounded-panel bg-panel p-0 text-ink shadow-2xl backdrop:bg-[#041a1f]/60`}
    >
      <div className="flex max-h-[inherit] flex-col">
        <header className="flex items-center justify-between gap-3 px-6 pb-2 pt-5">
          <h2 id={titleId} className="font-display text-2xl">
            {title}
          </h2>
          <button className="icon-btn -ml-2" onClick={onClose} aria-label="بستن">
            <X size={20} />
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto px-6 pb-6 pt-2">{children}</div>
      </div>
    </dialog>
  );
}

export interface Confirmation {
  title: string;
  body: string;
  action: string;
  run: () => Promise<unknown> | unknown;
}

export function ConfirmModal({ ask, onClose }: { ask: Confirmation; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await ask.run();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'انجام نشد');
      setBusy(false);
    }
  };
  return (
    <Modal title={ask.title} onClose={onClose}>
      <p className="mb-6 leading-8 text-muted">{ask.body}</p>
      <div className="flex gap-3">
        <button className="btn btn-danger flex-1" onClick={run} disabled={busy}>
          {ask.action}
        </button>
        <button className="btn btn-soft flex-1" onClick={onClose}>
          انصراف
        </button>
      </div>
    </Modal>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
  label: string;
  hint: string;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p id={id} className="text-[15px] font-bold">
          {label}
        </p>
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        aria-describedby={`${id}-hint`}
        onClick={() => onChange(!checked)}
        className={`relative h-9 w-[62px] shrink-0 rounded-full transition-colors ${checked ? 'bg-[#1c9c72]' : 'bg-line'}`}
      >
        <span
          className={`absolute top-1 h-7 w-7 rounded-full bg-white shadow-md transition-all ${checked ? 'left-1' : 'left-[30px]'}`}
        />
      </button>
    </div>
  );
}

export function Segments<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`h-[46px] shrink-0 rounded-full px-5 text-sm font-bold transition ${
            value === o.value
              ? 'bg-[#0d3d47] text-white dark:bg-coral dark:text-coral-ink'
              : 'bg-field hover:brightness-95 dark:hover:brightness-110'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Pager({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="صفحه‌ها" className="mt-5 flex items-center justify-center gap-4 text-sm">
      <button className="btn btn-soft" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        قبلی
      </button>
      <span className="text-muted">
        صفحه‌ی {page.toLocaleString('fa-IR')} از {totalPages.toLocaleString('fa-IR')}
      </span>
      <button className="btn btn-soft" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        بعدی
      </button>
    </nav>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-6 py-12 text-center leading-8 text-muted">{children}</p>;
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="px-6 py-14 text-center" role="alert">
      <p className="mb-5 text-muted">{message}</p>
      <button className="btn btn-primary" onClick={onRetry}>
        تلاش دوباره
      </button>
    </div>
  );
}

export function Skeleton({ className }: { className: string }) {
  return <div className={`animate-pulse bg-field ${className}`} />;
}

export const copyWithToast = async (text: string, done: string) => {
  if (await copyText(text)) toast.success(done);
  else toast.error('کپی نشد. متن را دستی انتخاب کنید');
};
