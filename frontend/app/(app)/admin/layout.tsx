'use client';

import Link from 'next/link';
import { useSession } from '@/components/SessionProvider';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { me } = useSession();
  if (me.role !== 'ADMIN') {
    return (
      <div className="page grid place-items-center text-center">
        <div>
          <p className="mb-5 text-muted">این بخش فقط برای ادمین است.</p>
          <Link href="/chat" className="btn btn-primary">
            برگشت به گفت‌وگوها
          </Link>
        </div>
      </div>
    );
  }
  return children;
}
