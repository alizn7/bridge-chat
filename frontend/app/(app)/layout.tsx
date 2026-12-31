import ChatProvider from '@/components/chat/ChatProvider';
import { BottomNav, Rail } from '@/components/Rail';
import SessionProvider from '@/components/SessionProvider';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ChatProvider>
        <div className="flex h-dvh flex-col bg-canvas md:flex-row">
          <Rail />
          <main className="min-h-0 min-w-0 flex-1 md:py-3 md:pl-3">{children}</main>
          <BottomNav />
        </div>
      </ChatProvider>
    </SessionProvider>
  );
}
