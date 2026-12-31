'use client';

import { Download, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { fileUrl } from '@/lib/api';

export default function Lightbox({ id, name, caption, onClose }: { id: string; name: string; caption: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label="نمایش تصویر"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => (e.target as HTMLElement).tagName !== 'IMG' && onClose()}
      className="m-0 h-dvh max-h-none w-screen max-w-none animate-fade bg-[#041a1f]/95 p-0 text-white"
    >
      <div className="flex h-full flex-col">
        <div className="flex justify-between p-3">
          <button className="grid h-12 w-12 place-items-center rounded-full hover:bg-white/10" aria-label="بستن" onClick={onClose}>
            <X size={24} />
          </button>
          <a
            href={fileUrl(id)}
            download={name}
            onClick={(e) => e.stopPropagation()}
            className="grid h-12 w-12 place-items-center rounded-full hover:bg-white/10"
            aria-label="دانلود تصویر"
          >
            <Download size={22} />
          </a>
        </div>
        <div className="grid min-h-0 flex-1 place-items-center px-4 pb-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={fileUrl(id)} alt={caption || name} className="max-h-full max-w-full rounded-2xl object-contain" />
        </div>
        {caption && <p className="px-6 pb-8 text-center leading-8">{caption}</p>}
      </div>
    </dialog>
  );
}
