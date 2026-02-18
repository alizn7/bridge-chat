'use client';

import { format } from 'date-fns';
import { Check, CheckCheck } from 'lucide-react';

interface Message {
  id: number;
  content: string;
  type: string;
  senderId: number;
  conversationId: number;
  createdAt: string;
  sender: { id: number; username: string; displayName: string | null };
}

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  showSender?: boolean;
}

const AVATAR_COLORS = [
  'bg-blue-600', 'bg-purple-600', 'bg-teal-600',
  'bg-pink-600', 'bg-orange-600', 'bg-green-600',
];

export default function MessageBubble({ message, isOwn, showSender }: MessageBubbleProps) {
  const formatTime = (dateStr: string) => {
    try { return format(new Date(dateStr), 'HH:mm'); } catch { return ''; }
  };

  const avatarColor = AVATAR_COLORS[message.sender.id % AVATAR_COLORS.length];
  const initials = (message.sender.displayName || message.sender.username)[0]?.toUpperCase();

  if (message.type === 'image') {
    return (
      <div className={`flex items-end gap-2 mb-2 msg-in ${isOwn ? 'flex-row' : 'flex-row-reverse'}`}>
        {!isOwn && (
          <div className={`w-7 h-7 ${avatarColor} rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0 mb-1`}>
            {initials}
          </div>
        )}
        <div className={`max-w-[65%] ${isOwn ? 'items-start' : 'items-end'} flex flex-col`}>
          {showSender && !isOwn && (
            <span className="text-xs text-blue-400 font-semibold mb-1 px-1">
              {message.sender.displayName || message.sender.username}
            </span>
          )}
          <div className={`rounded-2xl overflow-hidden ${isOwn ? 'rounded-tr-sm' : 'rounded-tl-sm'}`}>
            <img
              src={message.content}
              alt="تصویر"
              className="max-w-full max-h-64 object-cover cursor-pointer hover:opacity-90 transition-opacity"
              onClick={() => window.open(message.content, '_blank')}
            />
          </div>
          <span className={`text-xs mt-1 px-1 ${isOwn ? 'text-blue-300/60 text-right' : 'text-[var(--text-muted)] text-left'}`}>
            {formatTime(message.createdAt)}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-end gap-2 mb-1.5 msg-in ${isOwn ? 'flex-row' : 'flex-row-reverse'}`}>
      {!isOwn && (
        <div className={`w-7 h-7 ${avatarColor} rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0 mb-1`}>
          {initials}
        </div>
      )}
      <div className={`max-w-[70%] flex flex-col ${isOwn ? 'items-start' : 'items-end'}`}>
        {showSender && !isOwn && (
          <span className="text-xs text-blue-400 font-semibold mb-1 px-2">
            {message.sender.displayName || message.sender.username}
          </span>
        )}
        <div
          className={`
            rounded-2xl px-4 py-2.5 relative
            ${isOwn
              ? 'bg-[var(--accent)] text-white rounded-tr-sm'
              : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] rounded-tl-sm border border-[var(--border)]'
            }
          `}
          style={{ wordBreak: 'break-word' }}
        >
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
          <div className={`flex items-center gap-1 mt-0.5 ${isOwn ? 'justify-start' : 'justify-end'}`}>
            <span className={`text-xs ${isOwn ? 'text-blue-200/70' : 'text-[var(--text-muted)]'}`}>
              {formatTime(message.createdAt)}
            </span>
            {isOwn && <CheckCheck size={12} className="text-blue-200/70" />}
          </div>
        </div>
      </div>
    </div>
  );
}
