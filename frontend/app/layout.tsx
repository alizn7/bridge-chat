import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/vazirmatn';
import '@fontsource/lalezar/arabic-400.css';
import '@fontsource/lalezar/latin-400.css';
import './globals.css';
import { Toaster } from 'sonner';
import { themeScript } from '@/lib/theme';
import ServiceWorker from '@/components/ServiceWorker';

export const metadata: Metadata = {
  title: 'گذر، پیام‌رسان خصوصی روی سرور خودتان',
  description: 'پیام‌رسان دعوت‌نامه‌ای برای تیم‌ها و جمع‌های کوچک که کامل روی سرور خودتان اجرا می‌شود.',
  manifest: '/manifest.json',
  icons: { icon: '/icon.svg', apple: '/icons/icon-192.png' },
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'گذر' },
};

export const viewport: Viewport = {
  themeColor: '#0d3d47',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {children}
        <Toaster
          dir="rtl"
          position="top-center"
          toastOptions={{
            classNames: {
              toast: '!rounded-2xl !border-0 !bg-[#08282f] !font-sans !text-white !shadow-xl',
              error: '!bg-[#8f2a12]',
            },
          }}
        />
        <ServiceWorker />
      </body>
    </html>
  );
}
