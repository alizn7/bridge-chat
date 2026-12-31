'use client';

import { useParams } from 'next/navigation';
import ConversationList from '@/components/chat/ConversationList';

export default function ThreadsLayout({ children }: { children: React.ReactNode }) {
  const open = Boolean(useParams().id);
  return (
    <div className="flex h-full gap-3">
      <ConversationList className={`w-full md:flex md:w-[300px] lg:w-[340px] ${open ? 'hidden' : 'flex'}`} />
      <div className={`min-w-0 flex-1 md:block ${open ? '' : 'hidden'}`}>{children}</div>
    </div>
  );
}
