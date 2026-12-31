'use client';

import { Check, Mic, Paperclip, Pencil, Reply, SendHorizontal, Smile, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { readStore, writeStore } from '@/lib/browser';
import { duration, messageSummary, personName } from '@/lib/format';
import type { Message } from '@/lib/types';

const EMOJI =
  '😀 😄 😂 🤣 😊 😍 😘 😎 🤩 🤔 😐 😅 😢 😭 😡 😴 🤯 🥳 🙈 😇 👍 👎 👏 🙏 💪 🤝 👋 ✌️ 👀 🫶 ❤️ 💛 💚 💙 💔 🔥 ✨ 🎉 🎂 🌹 ☕ 🍕 ⚽ 🚀 💡 ✅ ❌ ⏰'.split(' ');
const MAX_VOICE_SECONDS = 600;

const draftKey = (id: number) => `gozar_draft_${id}`;

interface Props {
  conversationId: number;
  replyTo: Message | null;
  editing: Message | null;
  onCancel: () => void;
  onSend: (text: string) => void;
  onSaveEdit: (text: string) => Promise<boolean>;
  onEditLast: () => void;
  onVoice: (blob: Blob, seconds: number) => void;
  onFiles: (files: File[]) => void;
  onTyping: (active: boolean) => void;
}

export default function Composer({
  conversationId,
  replyTo,
  editing,
  onCancel,
  onSend,
  onSaveEdit,
  onEditLast,
  onVoice,
  onFiles,
  onTyping,
}: Props) {
  const [text, setText] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [recording, setRecording] = useState<{ seconds: number } | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const recorder = useRef<{ media: MediaRecorder; stream: MediaStream; started: number; keep: boolean } | null>(null);
  const typingAt = useRef(0);

  const resize = () => {
    const el = area.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
  };

  useEffect(() => {
    if (editing) setText(editing.content);
    else setText(readStore(draftKey(conversationId)) ?? '');
  }, [conversationId, editing]);
  useEffect(resize, [text]);

  useEffect(() => {
    if ((replyTo || editing) && window.matchMedia('(pointer: fine)').matches) area.current?.focus();
  }, [replyTo, editing]);

  const change = (value: string) => {
    setText(value);
    if (editing) return;
    writeStore(draftKey(conversationId), value.trim() ? value : null);
    const now = Date.now();
    if (value.trim() && now - typingAt.current > 3000) {
      typingAt.current = now;
      onTyping(true);
    }
  };

  const submit = async () => {
    const value = text.trim();
    if (!value) return;
    if (editing) {
      if (await onSaveEdit(value)) onCancel();
      return;
    }
    onSend(value);
    setText('');
    setEmojiOpen(false);
    writeStore(draftKey(conversationId), null);
    typingAt.current = 0;
    onTyping(false);
  };

  const insert = (emoji: string) => {
    const el = area.current!;
    const { selectionStart: start, selectionEnd: end } = el;
    change(text.slice(0, start) + emoji + text.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  };

  const finishRecording = useCallback((keep: boolean) => {
    if (!recorder.current) return;
    recorder.current.keep = keep;
    recorder.current.media.stop();
  }, []);

  useEffect(() => () => finishRecording(false), [conversationId, finishRecording]);

  const isRecording = Boolean(recording);
  useEffect(() => {
    if (!isRecording) return;
    const timer = setInterval(() => {
      const seconds = (Date.now() - recorder.current!.started) / 1000;
      setRecording({ seconds });
      if (seconds >= MAX_VOICE_SECONDS) finishRecording(true);
    }, 250);
    return () => clearInterval(timer);
  }, [isRecording, finishRecording]);

  const record = async () => {
    if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') {
      toast.error('ضبط صدا فقط روی HTTPS کار می‌کند');
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      toast.error('دسترسی به میکروفون داده نشد');
      return;
    }
    const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t));
    const media = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 });
    const chunks: Blob[] = [];
    const session = { media, stream, started: Date.now(), keep: false };
    media.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
    media.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const seconds = (Date.now() - session.started) / 1000;
      recorder.current = null;
      setRecording(null);
      if (!session.keep) return;
      if (seconds < 0.7) toast.error('پیام صوتی خیلی کوتاه بود');
      else onVoice(new Blob(chunks, { type: media.mimeType }), seconds);
    };
    recorder.current = session;
    media.start();
    setRecording({ seconds: 0 });
  };

  const context = editing ?? replyTo;
  const hasText = text.trim().length > 0;

  return (
    <div className="pb-safe px-3 pb-3 md:px-4 md:pb-4">
      {emojiOpen && (
        <div className="mb-2 grid max-w-sm animate-rise grid-cols-8 rounded-3xl bg-panel p-2 shadow-lg" role="group" aria-label="ایموجی">
          {EMOJI.map((e) => (
            <button key={e} type="button" onClick={() => insert(e)} className="grid aspect-square place-items-center rounded-xl text-[22px] hover:bg-field">
              {e}
            </button>
          ))}
        </div>
      )}
      <div className="rounded-[31px] bg-panel shadow-[0_6px_22px_rgb(8_40_47/.1)]">
        {context && (
          <div className="flex items-center gap-3 px-5 pt-3 text-sm">
            {editing ? <Pencil size={18} className="shrink-0 text-accent" /> : <Reply size={18} className="shrink-0 text-accent" />}
            <div className="min-w-0 flex-1 border-s-4 border-amber ps-3">
              <p className="font-bold">{editing ? 'ویرایش پیام' : `پاسخ به ${personName(context.sender)}`}</p>
              <p className="truncate text-muted">{messageSummary(context)}</p>
            </div>
            <button onClick={onCancel} className="icon-btn h-9 w-9" aria-label="انصراف">
              <X size={18} />
            </button>
          </div>
        )}

        {recording ? (
          <div className="flex h-[61px] items-center gap-3 px-2">
            <button onClick={() => finishRecording(false)} className="icon-btn text-accent" aria-label="دور انداختن صدا">
              <Trash2 size={20} />
            </button>
            <span className="h-3 w-3 animate-pulse rounded-full bg-coral" />
            <span className="flex-1 font-semibold" role="timer">
              در حال ضبط {duration(recording.seconds)}
            </span>
            <button
              onClick={() => finishRecording(true)}
              className="grid h-[46px] w-[46px] place-items-center rounded-full bg-coral text-coral-ink"
              aria-label="ارسال پیام صوتی"
            >
              <SendHorizontal size={21} className="rotate-180" />
            </button>
          </div>
        ) : (
          <div className="flex items-end gap-0.5 p-2">
            <button
              type="button"
              onClick={() => setEmojiOpen((v) => !v)}
              aria-expanded={emojiOpen}
              className="icon-btn"
              aria-label="ایموجی"
            >
              <Smile size={22} />
            </button>
            <textarea
              ref={area}
              rows={1}
              value={text}
              dir="auto"
              maxLength={4000}
              placeholder="پیام بنویسید"
              aria-label="متن پیام"
              onChange={(e) => change(e.target.value)}
              onKeyDown={(e) => {
                const touch = window.matchMedia('(pointer: coarse)').matches;
                if (e.key === 'Enter' && !e.shiftKey && !touch && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void submit();
                } else if (e.key === 'Escape') {
                  setEmojiOpen(false);
                  onCancel();
                } else if (e.key === 'ArrowUp' && !text) {
                  e.preventDefault();
                  onEditLast();
                }
              }}
              onPaste={(e) => {
                const files = [...e.clipboardData.files];
                if (files.length === 0) return;
                e.preventDefault();
                onFiles(files);
              }}
              className="max-h-[150px] min-w-0 flex-1 resize-none bg-transparent py-[9px] text-base leading-7 outline-none placeholder:text-right placeholder:text-muted"
            />
            {!editing && (
              <>
                <input
                  ref={picker}
                  type="file"
                  multiple
                  hidden
                  onChange={(e) => {
                    onFiles([...(e.target.files ?? [])]);
                    e.target.value = '';
                  }}
                />
                <button type="button" onClick={() => picker.current?.click()} className="icon-btn" aria-label="فرستادن عکس یا فایل" title="عکس یا فایل">
                  <Paperclip size={21} />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={hasText || editing ? () => void submit() : () => void record()}
              disabled={Boolean(editing) && !hasText}
              className="ms-1 grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full bg-coral text-coral-ink transition active:scale-95 disabled:opacity-50"
              aria-label={editing ? 'ذخیره‌ی ویرایش' : hasText ? 'ارسال' : 'ضبط پیام صوتی'}
            >
              {editing ? <Check size={22} /> : hasText ? <SendHorizontal size={21} className="rotate-180" /> : <Mic size={21} />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
