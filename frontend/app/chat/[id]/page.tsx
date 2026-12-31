'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Share2, Users, ArrowRight } from 'lucide-react';
import { api } from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';
import ChatSidebar from '@/components/chat/ChatSidebar';
import MessageBubble from '@/components/chat/MessageBubble';
import ChatInput from '@/components/chat/ChatInput';

interface Conversation {
  id: number;
  isGroup: boolean;
  name: string | null;
  inviteLink: string | null;
  participants: Array<{ id: number; username: string; displayName: string | null }>;
}

export default function ConversationPage() {
  const params = useParams();
  const router = useRouter();
  const convId = parseInt(params.id as string);

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { messages, typingUsers, onlineUsers, isConnected, sendMessage, startTyping, stopTyping, addMessages } = useSocket(convId);

  const userStr = typeof window !== 'undefined' ? localStorage.getItem('bridge_user') : null;
  const user = userStr ? JSON.parse(userStr) : null;

  useEffect(() => {
    if (!user) { router.push('/auth/login'); return; }
    loadData();
  }, [convId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [convRes, msgRes] = await Promise.all([
        api.getConversations() as Promise<{ conversations: Conversation[] }>,
        api.getMessages(convId) as Promise<{ messages: unknown[] }>,
      ]);

      const conv = convRes.conversations.find((c) => c.id === convId);
      setConversation(conv || null);
      addMessages(msgRes.messages as Parameters<typeof addMessages>[0]);
    } catch (error) {
      toast.error('خطا در بارگذاری');
    } finally {
      setLoading(false);
    }
  };

  const handleSend = (content: string) => {
    if (typingTimer.current) clearTimeout(typingTimer.current);
    stopTyping(convId);
    sendMessage(content, convId);
  };

  const handleTyping = () => {
    startTyping(convId);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => stopTyping(convId), 2500);
  };

  // navigator.clipboard is only defined in secure contexts (HTTPS / localhost).
  // Over plain HTTP it is undefined and throws, which is why the share button
  // appeared to do nothing before TLS was set up. Fall back to a hidden
  // textarea + execCommand so copying works on any origin.
  const copyToClipboard = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      /* fall through to legacy path */
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };

  const shareInviteLink = async () => {
    if (!conversation?.inviteLink) return;
    const link = `${window.location.origin}/join/${conversation.inviteLink}`;
    const ok = await copyToClipboard(link);
    if (ok) {
      toast.success('لینک دعوت کپی شد!');
    } else {
      toast.error('کپی نشد — لینک: ' + link);
    }
  };

  const getConvName = () => {
    if (!conversation) return '...';
    if (conversation.isGroup) return conversation.name || 'گروه';
    const other = conversation.participants.find((p) => p.id !== user?.userId);
    return other?.displayName || other?.username || 'کاربر';
  };

  const getSubtitle = () => {
    if (!conversation) return '';
    if (conversation.isGroup) return `${conversation.participants.length} عضو`;
    const other = conversation.participants.find((p) => p.id !== user?.userId);
    if (!other) return '';
    return onlineUsers.includes(other.id) ? 'آنلاین' : `@${other.username}`;
  };

  const isOnline = () => {
    if (!conversation || conversation.isGroup) return false;
    const other = conversation.participants.find((p) => p.id !== user?.userId);
    return other ? onlineUsers.includes(other.id) : false;
  };

  if (!user) return null;

  return (
    <div className="flex h-screen bg-gray-950">
      {/* Sidebar - hidden on mobile */}
      <div className="hidden md:flex">
        <ChatSidebar
          currentConvId={convId}
          currentUserId={user.userId}
          onlineUsers={onlineUsers}
        />
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Chat header */}
        <div className="flex items-center gap-3 p-4 border-b border-gray-800 bg-gray-900">
          <button
            onClick={() => router.push('/chat')}
            className="md:hidden p-2 text-gray-400 hover:text-white rounded-lg"
          >
            <ArrowRight size={20} />
          </button>

          <div className="relative">
            <div className={`w-10 h-10 ${conversation?.isGroup ? 'bg-purple-600' : 'bg-blue-600'} rounded-full flex items-center justify-center font-bold text-white`}>
              {conversation?.isGroup ? <Users size={16} /> : getConvName()[0]?.toUpperCase()}
            </div>
            {isOnline() && (
              <div className="absolute bottom-0 left-0 w-3 h-3 bg-green-500 rounded-full border-2 border-gray-900" />
            )}
          </div>

          <div className="flex-1">
            <h2 className="font-semibold text-white">{getConvName()}</h2>
            <p className={`text-xs ${isOnline() ? 'text-green-400' : 'text-gray-500'}`}>
              {getSubtitle()}
            </p>
          </div>

          {/* Share invite link for groups */}
          {conversation?.isGroup && conversation.inviteLink && (
            <button
              onClick={shareInviteLink}
              className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
              title="کپی لینک دعوت"
            >
              <Share2 size={18} />
            </button>
          )}

          {/* Connection status */}
          {!isConnected && (
            <div className="flex items-center gap-1 text-xs text-yellow-500">
              <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse" />
              قطع
            </div>
          )}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-gray-500">در حال بارگذاری...</div>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center text-gray-600">
                <p>هنوز پیامی نیست</p>
                <p className="text-sm mt-1">اولین پیام را بفرستید!</p>
              </div>
            </div>
          ) : (
            messages.map((msg, i) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                isOwn={msg.senderId === user.userId}
                showSender={conversation?.isGroup && msg.senderId !== user.userId && (i === 0 || messages[i-1]?.senderId !== msg.senderId)}
              />
            ))
          )}

          {/* Typing indicator */}
          {typingUsers.length > 0 && (
            <div className="flex justify-end">
              <div className="bg-gray-800 rounded-2xl rounded-tl-sm px-4 py-2.5 flex items-center gap-1">
                <span className="text-xs text-gray-400 ml-1">
                  {typingUsers[0].username} در حال تایپ
                </span>
                <div className="flex gap-1">
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full typing-dot" />
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full typing-dot" />
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full typing-dot" />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <ChatInput
          onSendMessage={handleSend}
          onTyping={handleTyping}
          disabled={!isConnected}
        />
      </div>
    </div>
  );
}
