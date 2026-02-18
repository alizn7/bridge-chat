'use client';

import { useState, useRef, useCallback } from 'react';
import { Send, Image, X } from 'lucide-react';

interface ChatInputProps {
  onSendMessage: (content: string, type?: 'text' | 'image') => void;
  disabled?: boolean;
  onTyping?: () => void;
}

export default function ChatInput({ onSendMessage, disabled, onTyping }: ChatInputProps) {
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const send = useCallback(() => {
    const trimmed = message.trim();
    if (!trimmed || disabled) return;
    onSendMessage(trimmed, 'text');
    setMessage('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  }, [message, disabled, onSendMessage]);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setMessage(e.target.value);
    onTyping?.();
    // auto-resize
    const ta = e.target;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 120) + 'px';
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    if (file.size > 5 * 1024 * 1024) { alert('حداکثر حجم تصویر ۵ مگابایت است'); return; }

    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const sendImage = () => {
    if (!preview) return;
    setUploading(true);
    onSendMessage(preview, 'image');
    setPreview(null);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="chat-input-area border-t border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3">
      {/* Image preview */}
      {preview && (
        <div className="mb-3 relative inline-block">
          <img src={preview} alt="پیش‌نمایش" className="h-24 rounded-xl object-cover border border-[var(--border)]" />
          <button
            onClick={() => { setPreview(null); if (fileRef.current) fileRef.current.value = ''; }}
            className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center hover:bg-red-400 transition-colors"
          >
            <X size={12} className="text-white" />
          </button>
          <button
            onClick={sendImage}
            disabled={uploading}
            className="mt-2 flex items-center gap-2 px-3 py-1.5 bg-[var(--accent)] text-white rounded-lg text-sm hover:bg-[var(--accent-hover)] transition-colors disabled:opacity-50"
          >
            <Send size={14} />
            ارسال تصویر
          </button>
        </div>
      )}

      <div className="flex items-end gap-2">
        {/* File upload */}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFile}
        />
        <button
          onClick={() => fileRef.current?.click()}
          disabled={disabled}
          className="p-2.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded-xl transition-colors disabled:opacity-40 flex-shrink-0"
          data-tooltip="ارسال تصویر"
        >
          <Image size={20} />
        </button>

        {/* Textarea */}
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={message}
            onChange={handleChange}
            onKeyDown={handleKey}
            disabled={disabled}
            placeholder="پیام بنویسید... (Enter برای ارسال)"
            rows={1}
            dir="rtl"
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border)] rounded-xl px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none resize-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-glow)] transition-all disabled:opacity-40"
            style={{ minHeight: '42px', maxHeight: '120px' }}
          />
        </div>

        {/* Send button */}
        <button
          onClick={send}
          disabled={disabled || !message.trim()}
          className="p-2.5 bg-[var(--accent)] text-white rounded-xl hover:bg-[var(--accent-hover)] transition-all disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0 active:scale-95"
          style={{ minWidth: '42px', minHeight: '42px' }}
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}
