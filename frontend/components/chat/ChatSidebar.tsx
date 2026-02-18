'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Search, Plus, Users, LogOut, Settings } from 'lucide-react';
import { api } from '@/lib/api';

interface Conversation {
  id: number;
  isGroup: boolean;
  name: string | null;
  inviteLink: string | null;
  participants: Array<{ id: number; username: string; displayName: string | null }>;
  messages: Array<{ content: string; sender: { username: string } }>;
}

interface SearchUser {
  id: number;
  username: string;
  displayName: string | null;
}

interface ChatSidebarProps {
  currentConvId?: number;
  currentUserId: number;
  onlineUsers: number[];
}

export default function ChatSidebar({ currentConvId, currentUserId, onlineUsers }: ChatSidebarProps) {
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [groupName, setGroupName] = useState('');

  useEffect(() => {
    loadConversations();
  }, []);

  const loadConversations = async () => {
    try {
      const res = await api.getConversations() as { conversations: Conversation[] };
      setConversations(res.conversations);
    } catch {
      // silent
    }
  };

  useEffect(() => {
    if (searchQuery.length < 2) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.searchUsers(searchQuery);
        setSearchResults(res.users);
      } catch {
        // silent
      } finally {
        setSearching(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const startChat = async (userId: number) => {
    try {
      const res = await api.startDirectChat(userId) as { conversation: Conversation };
      setSearchQuery('');
      setSearchResults([]);
      loadConversations();
      router.push(`/chat/${res.conversation.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'خطا در شروع چت');
    }
  };

  const createGroup = async () => {
    if (!groupName.trim()) return;
    try {
      const res = await api.createGroup(groupName, []) as { conversation: Conversation };
      setGroupName('');
      setShowCreateGroup(false);
      loadConversations();
      router.push(`/chat/${res.conversation.id}`);
      toast.success('گروه ساخته شد');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'خطا');
    }
  };

  const logout = () => {
    localStorage.removeItem('bridge_token');
    localStorage.removeItem('bridge_user');
    router.push('/auth/login');
  };

  const getConvName = (conv: Conversation) => {
    if (conv.isGroup) return conv.name || 'گروه بدون نام';
    const other = conv.participants.find((p) => p.id !== currentUserId);
    return other?.displayName || other?.username || 'کاربر';
  };

  const getConvUsername = (conv: Conversation) => {
    if (conv.isGroup) return null;
    const other = conv.participants.find((p) => p.id !== currentUserId);
    return other ? `@${other.username}` : null;
  };

  const isOnline = (conv: Conversation) => {
    if (conv.isGroup) return false;
    const other = conv.participants.find((p) => p.id !== currentUserId);
    return other ? onlineUsers.includes(other.id) : false;
  };

  return (
    <div className="w-80 bg-gray-900 border-l border-gray-800 flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-gray-800">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            🌉 پل
          </h1>
          <div className="flex gap-2">
            <button
              onClick={() => setShowCreateGroup(!showCreateGroup)}
              className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
              title="گروه جدید"
            >
              <Users size={18} />
            </button>
            <button
              onClick={() => router.push('/chat/settings')}
              className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
              title="تنظیمات"
            >
              <Settings size={18} />
            </button>
            <button
              onClick={logout}
              className="p-2 text-gray-400 hover:text-red-400 hover:bg-gray-800 rounded-lg transition-colors"
              title="خروج"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>

        {/* Search box */}
        <div className="relative">
          <Search size={16} className="absolute right-3 top-3 text-gray-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجوی کاربر با @username"
            className="w-full bg-gray-800 rounded-xl pr-9 pl-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all"
            dir="rtl"
          />
        </div>
      </div>

      {/* Create group form */}
      {showCreateGroup && (
        <div className="p-3 border-b border-gray-800 bg-gray-850">
          <p className="text-xs text-gray-400 mb-2">نام گروه جدید:</p>
          <div className="flex gap-2">
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="مثلاً: تیم توسعه"
              className="flex-1 bg-gray-800 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              onKeyDown={(e) => e.key === 'Enter' && createGroup()}
            />
            <button
              onClick={createGroup}
              className="bg-blue-600 hover:bg-blue-500 text-white px-3 py-2 rounded-lg text-sm transition-colors"
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Search results */}
      {searchQuery.length >= 2 && (
        <div className="border-b border-gray-800">
          {searching && (
            <div className="p-3 text-center text-gray-500 text-sm">در حال جستجو...</div>
          )}
          {!searching && searchResults.length === 0 && (
            <div className="p-3 text-center text-gray-500 text-sm">کاربری پیدا نشد</div>
          )}
          {searchResults.map((user) => (
            <button
              key={user.id}
              onClick={() => startChat(user.id)}
              className="w-full flex items-center gap-3 p-3 hover:bg-gray-800 transition-colors text-right"
            >
              <div className="w-9 h-9 bg-blue-600 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                {user.username[0].toUpperCase()}
              </div>
              <div>
                <p className="text-white text-sm font-medium">{user.displayName || user.username}</p>
                <p className="text-gray-500 text-xs">@{user.username}</p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Conversations list */}
      <div className="flex-1 overflow-y-auto">
        {conversations.length === 0 && (
          <div className="p-6 text-center text-gray-600 text-sm">
            هنوز چتی ندارید.
            <br />
            با جستجو کاربر، چت شروع کنید.
          </div>
        )}
        {conversations.map((conv) => (
          <button
            key={conv.id}
            onClick={() => router.push(`/chat/${conv.id}`)}
            className={`w-full flex items-center gap-3 p-4 hover:bg-gray-800 transition-colors text-right border-b border-gray-800/50 ${
              currentConvId === conv.id ? 'bg-gray-800' : ''
            }`}
          >
            <div className="relative flex-shrink-0">
              <div className={`w-10 h-10 ${conv.isGroup ? 'bg-purple-600' : 'bg-blue-600'} rounded-full flex items-center justify-center text-sm font-bold text-white`}>
                {conv.isGroup ? <Users size={16} /> : getConvName(conv)[0]?.toUpperCase()}
              </div>
              {!conv.isGroup && isOnline(conv) && (
                <div className="absolute bottom-0 left-0 w-3 h-3 bg-green-500 rounded-full border-2 border-gray-900" />
              )}
            </div>
            <div className="flex-1 min-w-0 text-right">
              <p className="text-white text-sm font-medium truncate">{getConvName(conv)}</p>
              <p className="text-gray-500 text-xs truncate">
                {getConvUsername(conv) || (conv.isGroup ? 'گروه' : '')}
              </p>
              {conv.messages[0] && (
                <p className="text-gray-600 text-xs truncate mt-0.5">
                  {conv.messages[0].content}
                </p>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
