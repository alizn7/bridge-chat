'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import ChatSidebar from '@/components/chat/ChatSidebar';
import { useSocket } from '@/hooks/useSocket';

export default function ChatPage() {
  const router = useRouter();
  const { onlineUsers } = useSocket();

  useEffect(() => {
    const token = localStorage.getItem('bridge_token');
    if (!token) {
      router.push('/auth/login');
    }
  }, [router]);

  const userStr = typeof window !== 'undefined' ? localStorage.getItem('bridge_user') : null;
  const user = userStr ? JSON.parse(userStr) : null;

  if (!user) return null;

  return (
    <div className="flex h-screen bg-gray-950">
      <ChatSidebar
        currentUserId={user.userId}
        onlineUsers={onlineUsers}
      />
      {/* Empty state */}
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-gray-600">
          <div className="text-6xl mb-4">🌉</div>
          <p className="text-xl font-medium text-gray-500">یک مکالمه انتخاب کنید</p>
          <p className="text-sm mt-2">یا با جستجو، چت جدید شروع کنید</p>
        </div>
      </div>
    </div>
  );
}
