import { Check, Copy, Ticket as TicketIcon } from 'lucide-react';
import Link from 'next/link';
import ChatPreview from '@/components/landing/ChatPreview';
import { Logo } from '@/components/Logo';
import Scene from '@/components/scene/Scene';
import Ticket from '@/components/Ticket';

const bars = [58, 66, 52, 78, 90, 100, 46, 63, 82, 94, 85, 108, 119, 68];

const adminPoints = [
  'ساخت کد دعوت با ظرفیت مشخص',
  'غیرفعال کردن حساب، با خروج فوری از همه‌ی دستگاه‌ها',
  'لاگ ورود، دعوت و تغییر نقش، بدون متن پیام‌ها',
  'وضعیت زنده‌ی nginx، فرانت‌اند، بک‌اند و پایگاه داده',
];

export default function Landing() {
  return (
    <div className="h-full overflow-y-auto scroll-smooth bg-panel">
      <div className="relative min-h-[min(860px,100dvh)] overflow-hidden bg-[#0b3741] text-white max-md:min-h-[700px]">
        <Scene />
        <header className="relative mx-auto flex max-w-[1154px] items-center px-5 pt-[22px] xl:px-0">
          <Link href="/" aria-label="گذر">
            <Logo />
          </Link>
          <nav aria-label="بخش‌های صفحه" className="ms-20 hidden gap-6 font-semibold md:flex">
            <a href="#live" className="hover:text-amber">نمایش زنده</a>
            <a href="#admin" className="hover:text-amber">پنل ادمین</a>
            <a href="#invite" className="hover:text-amber">دعوت‌نامه</a>
          </nav>
          <Link href="/chat" className="btn btn-primary ms-auto">
            ورود
          </Link>
        </header>

        <div className="relative mx-auto max-w-[1220px] px-5 pt-14 text-center md:pt-[74px]">
          <h1 className="font-display text-[34px] leading-[1.35] md:text-[clamp(48px,5.2vw,78px)] md:leading-[1.25]">
            پیام‌رسان خصوصی، روی سرور خودتان
          </h1>
          <p className="mx-auto mt-3 max-w-[720px] text-base leading-8 text-white/90 md:mt-4 md:text-xl md:leading-9">
            گذر برای تیم‌ها و جمع‌های کوچک است. فقط با دعوت می‌شود وارد شد. پیام‌ها، فایل‌ها و حتی فونت‌ها روی همان سرور می‌مانند.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5 md:mt-8 md:gap-3">
            <Link href="/auth/register" className="btn btn-primary h-[52px] gap-2 px-4 text-sm min-[380px]:px-5 min-[380px]:text-[15px] md:px-[26px] md:text-base">
              ورود با کد دعوت
              <TicketIcon size={20} />
            </Link>
            <a
              href="#live"
              className="btn h-[52px] border border-white/40 bg-[#39545a]/60 px-4 text-sm text-white min-[380px]:px-5 min-[380px]:text-[15px] hover:bg-[#39545a]/80 md:px-[26px] md:text-base"
            >
              دیدن محیط چت
            </a>
          </div>

          <div aria-hidden="true" className="absolute inset-x-0 top-[250px] hidden xl:block">
            <div className="absolute right-0 animate-rise rounded-[24px] rounded-br-[5px] bg-white px-5 py-3 text-start text-[#08282f] shadow-[0_14px_34px_rgb(4_26_31/.35)]">
              <p className="font-bold">رسیدی؟</p>
              <p className="text-end text-[13px] opacity-60">۱۸:۴۲</p>
            </div>
            <div
              className="absolute left-0 top-5 animate-rise rounded-[24px] rounded-bl-[5px] bg-coral px-5 py-3 text-start text-coral-ink shadow-[0_14px_34px_rgb(4_26_31/.35)]"
              style={{ animationDelay: '.7s' }}
            >
              <p className="font-bold">آره، همین الان از پل رد شدم</p>
              <p className="text-end text-[13px] opacity-60">۱۸:۴۳</p>
            </div>
          </div>
        </div>
      </div>

      <main>
        <section id="live" className="mx-auto max-w-[1200px] scroll-mt-4 px-4 py-16 md:py-24">
          <h2 className="font-display text-[34px] leading-tight md:text-[52px]">همه‌ی گفت‌وگو در یک نگاه</h2>
          <p className="mb-9 mt-3 max-w-2xl text-lg leading-9 text-muted">
            پاسخ، واکنش، سنجاق، عکس، فایل و پیام صوتی. این نمونه زنده است، در آن بنویسید یا روی واکنش‌ها بزنید.
          </p>
          <ChatPreview />
        </section>

        <section className="bg-amber text-[#08282f]">
          <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-5 py-16 md:grid-cols-2 md:py-20">
            <div>
              <h2 className="font-display text-[34px] leading-tight md:text-[48px]">اینترنت قطع شد؟ پیام سر جایش است</h2>
              <p className="mt-4 max-w-xl text-lg leading-9">
                پیام در صف می‌ماند، حتی اگر صفحه را ببندید. با وصل شدن دوباره، به همان ترتیب فرستاده می‌شود و هیچ پیامی دو بار نمی‌رسد.
              </p>
            </div>
            <div className="space-y-3" aria-hidden="true">
              {[
                ['قطار وارد تونل شد', 'در صف ارسال'],
                ['تا نیم ساعت دیگر می‌رسم', 'در صف ارسال'],
                ['رسیدم، کدام در؟', 'خوانده شد'],
              ].map(([text, state], i) => (
                <div
                  key={text}
                  className={`w-fit rounded-[22px] rounded-bl-[5px] bg-teal px-5 py-3 text-white ${i === 1 ? 'ms-auto me-10' : 'ms-auto'} ${i < 2 ? 'opacity-70' : ''}`}
                >
                  <p className="text-[17px]">{text}</p>
                  <p className="mt-0.5 text-end text-[13px] opacity-80">{state}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="admin" className="mx-auto grid max-w-[1200px] scroll-mt-4 items-center gap-12 px-5 py-16 md:grid-cols-[1fr_1.15fr] md:py-24">
          <div>
            <h2 className="font-display text-[34px] leading-tight md:text-[48px]">اختیار سرور دست شماست</h2>
            <ul className="mt-6 space-y-4 text-lg leading-8">
              {adminPoints.map((p) => (
                <li key={p} className="flex gap-3">
                  <Check size={22} className="mt-1 shrink-0 text-lagoon" aria-hidden="true" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[34px] bg-canvas p-3" aria-hidden="true">
            <div className="rounded-[24px] bg-panel p-5 md:p-7">
              <p className="mb-5 font-display text-[28px]">داشبورد</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[22px] bg-coral p-4 text-coral-ink">
                  <p className="text-sm">کاربران فعال</p>
                  <p className="font-display text-4xl leading-snug">۶</p>
                </div>
                <div className="rounded-[22px] bg-teal p-4 text-white">
                  <p className="text-sm">پیام‌ها در دو هفته</p>
                  <p className="font-display text-4xl leading-snug">۱٬۵۸۴</p>
                </div>
              </div>
              <div className="mt-3 rounded-[22px] border-2 border-line p-4">
                <p className="mb-3 text-sm font-bold">پیام‌های هر روز</p>
                <div className="flex h-32 items-end gap-2 border-b-2 border-line">
                  {bars.map((h, i) => (
                    <span key={i} className={`flex-1 rounded-t ${i === 12 ? 'bg-coral' : 'bg-lagoon'}`} style={{ height: `${h / 1.2}%` }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="invite" className="scroll-mt-4 bg-[#0d3d47] text-white">
          <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-5 py-16 md:grid-cols-2 md:py-24">
            <div>
              <h2 className="font-display text-[34px] leading-tight md:text-[48px]">در فقط با دعوت باز می‌شود</h2>
              <p className="mt-4 max-w-xl text-lg leading-9 text-white/85">
                هر عضو یک کد پنج‌نفره دارد. ادمین می‌تواند کد بزرگ‌تر بسازد یا هر کدی را از کار بیندازد.
              </p>
              <Link href="/auth/register" className="btn btn-primary mt-7 h-[52px] text-base">
                کد دعوت دارم
              </Link>
            </div>
            <div className="max-w-md text-ink [&>div>div]:border-[#0d3d47] md:ms-auto md:w-full" aria-hidden="true">
              <Ticket stub={<Copy size={22} />}>
                <p className="text-sm text-muted">فعال</p>
                <p className="mt-1.5 text-start text-2xl font-bold tracking-wide">
                  <bdi dir="ltr">GZR-7K2M-Q9XD</bdi>
                </p>
                <div className="mb-2.5 mt-4 h-2 rounded-full bg-line">
                  <div className="h-full w-3/5 rounded-full bg-lagoon" />
                </div>
                <p className="text-sm text-muted">۳ از ۵ نفر</p>
              </Ticket>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#08282f] text-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-5 py-8">
          <Logo />
          <p className="text-sm text-white/70">متن‌باز با مجوز MIT</p>
        </div>
      </footer>
    </div>
  );
}
