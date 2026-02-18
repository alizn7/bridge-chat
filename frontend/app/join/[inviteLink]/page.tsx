'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { api } from '@/lib/api';

export default function JoinGroupPage() {
  const params = useParams();
  const router = useRouter();
  const inviteLink = params.inviteLink as string;
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');

  useEffect(() => {
    const token = localStorage.getItem('bridge_token');
    if (!token) {
      router.push(`/auth/login?redirect=/join/${inviteLink}`);
      return;
    }

    api.joinGroup(inviteLink)
      .then((res: unknown) => {
        const result = res as { conversation: { id: number; name: string } };
        setStatus('success');
        toast.success(`به گروه "${result.conversation.name}" پیوستید`);
        setTimeout(() => router.push(`/chat/${result.conversation.id}`), 1500);
      })
      .catch((err: Error) => {
        setStatus('error');
        toast.error(err.message || 'لینک نامعتبر است');
      });
  }, [inviteLink, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-950">
      <div className="bg-gray-900 rounded-2xl p-8 text-center border border-gray-800 max-w-sm w-full mx-4">
        {status === 'loading' && (
          <>
            <div className="text-4xl mb-4 animate-spin">⚙️</div>
            <p className="text-white">در حال پیوستن به گروه...</p>
          </>
        )}
        {status === 'success' && (
          <>
            <div className="text-4xl mb-4">✅</div>
            <p className="text-white font-bold">موفق!</p>
            <p className="text-gray-400 text-sm mt-1">در حال انتقال...</p>
          </>
        )}
        {status === 'error' && (
          <>
            <div className="text-4xl mb-4">❌</div>
            <p className="text-white font-bold">خطا در پیوستن</p>
            <p className="text-gray-400 text-sm mt-1">لینک نامعتبر یا منقضی شده</p>
            <button
              onClick={() => router.push('/chat')}
              className="mt-4 bg-blue-600 hover:bg-blue-500 text-white px-6 py-2 rounded-xl text-sm"
            >
              بازگشت به چت
            </button>
          </>
        )}
      </div>
    </div>
  );
}
