import bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { config } from '../config';
import { prisma } from '../db';
import { uploadPath } from '../services/upload.service';

// Fills an empty install with sample people and chats, to look around or take
// screenshots. The password must be given, so no account has a known default.

const password = process.env.DEMO_PASSWORD || '';
const DAY = 24 * 60 * 60 * 1000;
const DEMO_DIR = path.resolve(__dirname, '../../demo');

// The sample day ends at 10:24. Before that hour, "today" in the sample is yesterday.
const localHour = Number(new Date().toLocaleString('en-US', { timeZone: config.timezone, hour: 'numeric', hourCycle: 'h23' }));
const shift = localHour < 11 ? 1 : 0;

const at = (daysAgo: number, hour: number, minute: number) => {
  const [y, m, d] = new Date(Date.now() - (daysAgo + shift) * DAY).toLocaleDateString('en-CA', { timeZone: config.timezone }).split('-');
  const utc = Date.UTC(Number(y), Number(m) - 1, Number(d), hour, minute);
  const local = new Date(new Date(utc).toLocaleString('en-US', { timeZone: config.timezone })).getTime();
  const plain = new Date(new Date(utc).toLocaleString('en-US', { timeZone: 'UTC' })).getTime();
  return new Date(utc - (local - plain));
};

const run = async () => {
  if (password.length < 6) throw new Error('Run with DEMO_PASSWORD=<at least 6 characters>');
  if ((await prisma.message.count()) > 0) throw new Error('This database already has messages. Demo data needs an empty install');

  const passwordHash = await bcrypt.hash(password, config.bcryptRounds);
  const person = (username: string, displayName: string, avatar: string, joined: number, extra = {}) =>
    prisma.user.create({
      data: { username, displayName, avatar, passwordHash, createdAt: at(joined, 10, 0), lastSeenAt: at(0, 8, 40), ...extra },
    });

  const ali = await person('ali.dev', 'علی', 'p1', 90, { role: 'ADMIN' });
  const sara = await person('sara.design', 'سارا', 'p2', 88, { role: 'ADMIN' });
  const nima = await person('nima', 'نیما', 'p3', 88);
  const hasti = await person('hasti.m', 'هستی', 'p4', 81);
  const parsa = await person('parsa', 'پارسا', 'p5', 59);
  const kian = await person('kian.k', 'کیان', 'p6', 46, { isActive: false });
  const negar = await person('negar', 'نگار', 'p7', 41);

  const chat = async (users: Array<{ id: number }>, group?: { name: string; avatar: string }) => {
    const ids = users.map((u) => u.id);
    return prisma.conversation.create({
      data: {
        isGroup: Boolean(group),
        name: group?.name,
        avatar: group?.avatar,
        inviteLink: group ? randomUUID() : null,
        directKey: group ? null : `${Math.min(...ids)}:${Math.max(...ids)}`,
        createdAt: at(40, 9, 0),
        members: { create: ids.map((userId, i) => ({ userId, role: group && i === 0 ? 'OWNER' : 'MEMBER' })) },
      },
    });
  };

  const say = async (
    conversationId: number,
    senderId: number,
    content: string,
    createdAt: Date,
    extra: { replyToId?: number; image?: string; size?: [number, number] } = {}
  ) => {
    const message = await prisma.message.create({
      data: { conversationId, senderId, content, createdAt, replyToId: extra.replyToId, type: extra.image ? 'image' : 'text' },
    });
    if (extra.image) {
      const source = path.join(DEMO_DIR, `${extra.image}.png`);
      const attachment = await prisma.attachment.create({
        data: {
          kind: 'image',
          name: `${extra.image}.png`,
          mime: 'image/png',
          size: (await fs.stat(source)).size,
          width: extra.size![0],
          height: extra.size![1],
          uploaderId: senderId,
          messageId: message.id,
        },
      });
      await fs.mkdir(config.uploadDir, { recursive: true });
      await fs.copyFile(source, uploadPath(attachment.id));
    }
    return message;
  };

  const design = await chat([sara, nima, hasti, ali, parsa], { name: 'تیم طراحی محصول', avatar: 'g1' });
  const hiking = await chat([kian, negar, sara, ali, nima], { name: 'کوهنوردی جمعه', avatar: 'g2' });
  const infra = await chat([ali, nima, parsa], { name: 'زیرساخت و استقرار', avatar: 'g3' });
  const withSara = await chat([ali, sara]);
  const withNima = await chat([ali, nima]);
  const withHasti = await chat([ali, hasti]);
  const withParsa = await chat([ali, parsa]);

  const sideChat = await chat([nima, parsa]);

  const lines = ['صبح بخیر', 'فایل را گذاشتم در گروه', 'بررسی می‌کنم و خبر می‌دهم', 'عالی شد', 'فردا ادامه می‌دهیم', 'لینکش را بفرست', 'انجام شد', 'یک سؤال دارم'];
  const perDay = [31, 26, 34, 22, 38, 47, 18, 29, 41, 44, 36, 49, 52];
  await prisma.message.createMany({
    data: perDay.flatMap((count, day) =>
      Array.from({ length: count }, (_, i) => ({
        conversationId: day < 9 ? infra.id : sideChat.id,
        senderId: day < 9 ? [ali.id, nima.id, parsa.id][i % 3] : [nima.id, parsa.id][i % 2],
        content: lines[(i * 5 + day) % lines.length],
        createdAt: at(perDay.length - day, 9 + Math.floor(i / 6), (i * 7) % 60),
      }))
    ),
  });

  await say(withParsa.id, parsa.id, 'رسید، وارد شدم.', at(5, 17, 12));
  await say(withHasti.id, hasti.id, 'متن راهنما را کوتاه‌تر کردم.', at(4, 12, 30));
  await say(infra.id, nima.id, 'نسخه‌ی تازه روی سرور رفت.', at(3, 18, 5));
  await say(infra.id, ali.id, 'لاگ‌ها را هم دیدم. خطایی نیست.', at(3, 18, 20));
  await say(withNima.id, nima.id, 'صف ارسال را روی اینترنت ضعیف هم امتحان کردم.', at(1, 20, 2));
  await say(withNima.id, ali.id, 'دمت گرم. پس امشب منتشر می‌کنیم.', at(1, 20, 6));

  const start = await say(hiking.id, kian.id, 'حرکت: جمعه ساعت ۵ صبح', at(2, 19, 0));
  const photo = await say(hiking.id, kian.id, 'این هم عکس هفته‌ی پیش.', at(1, 21, 10), { image: 'mountain', size: [1200, 800] });
  await say(hiking.id, negar.id, 'چادر را من می‌آورم.', at(1, 21, 14), { image: 'tent', size: [1200, 960] });
  await say(hiking.id, ali.id, 'من هم چای و فلاسک.', at(1, 21, 20));

  const review = await say(design.id, sara.id, 'جلسه‌ی مرور طرح، چهارشنبه ساعت ۱۶', at(1, 11, 0));
  const draft = await say(design.id, sara.id, 'نسخه‌ی تازه‌ی داشبورد آماده شد.', at(0, 9, 12), { image: 'dashboard', size: [1200, 800] });
  const question = await say(design.id, nima.id, 'خیلی تمیز شده. ستون کناری کمی باریک نیست؟', at(0, 9, 18));
  await say(design.id, ali.id, 'روی گوشی امتحانش کردم، خوب جا می‌شود.', at(0, 9, 21), { replyToId: question.id });
  const promise = await say(design.id, ali.id, 'تا ظهر نسخه‌ی قابل کلیک را هم می‌فرستم.', at(0, 9, 21));

  await say(withSara.id, ali.id, 'طرح صفحه‌ی ورود را دیدی؟', at(0, 10, 1));
  await say(withSara.id, sara.id, 'آره، خیلی خوب شده.', at(0, 10, 4));
  await say(withSara.id, sara.id, 'فقط رنگ دکمه را یک بار دیگر ببینیم.', at(0, 10, 5));

  const react = (messageId: number, emoji: string, users: Array<{ id: number }>) =>
    prisma.reaction.createMany({ data: users.map((u) => ({ messageId, emoji, userId: u.id })) });
  await react(draft.id, '😍', [nima, hasti, parsa]);
  await react(draft.id, '👏', [ali, hasti]);
  await react(promise.id, '🔥', [sara, nima]);
  await react(photo.id, '❤️', [negar, sara, ali, nima]);
  await prisma.conversation.update({ where: { id: design.id }, data: { pinnedMessageId: review.id } });
  await prisma.conversation.update({ where: { id: hiking.id }, data: { pinnedMessageId: start.id } });

  for (const c of await prisma.conversation.findMany({ include: { messages: { orderBy: { id: 'desc' }, take: 3 } } })) {
    const [last, , third] = c.messages;
    if (!last) continue;
    await prisma.conversation.update({ where: { id: c.id }, data: { lastMessageAt: last.createdAt } });
    await prisma.membership.updateMany({ where: { conversationId: c.id }, data: { lastReadId: last.id } });
    if (c.id === withSara.id) {
      await prisma.membership.updateMany({ where: { conversationId: c.id, userId: ali.id }, data: { lastReadId: third.id } });
    }
  }

  const invite = (code: string, maxUses: number, usedCount: number, createdBy: number, isActive = true) =>
    prisma.inviteCode.create({ data: { code, maxUses, usedCount, createdBy, isActive } });
  await invite('GZR-M8WE-3HTN', 3, 0, sara.id, false);
  await invite('GZR-T4LB-W6RC', 5, 5, sara.id);
  await invite('GZR-Q9XD-2FVP', 10, 1, ali.id);
  await invite('GZR-7K2M-J5AS', 5, 3, ali.id);

  const log = (userId: number | null, action: string, createdAt: Date, meta: object = {}) =>
    prisma.log.create({ data: { userId, action, createdAt, ip: '192.168.1.24', meta: JSON.stringify(meta) } });
  await log(hasti.id, 'LOGIN', at(0, 8, 5));
  await log(ali.id, 'INVITE_CREATED', at(0, 8, 32), { code: 'GZR-Q9XD-2FVP' });
  await log(ali.id, 'ROLE_CHANGED', at(0, 9, 15), { targetUserId: sara.id, to: 'ADMIN' });
  await log(kian.id, 'GROUP_CREATED', at(0, 9, 40), { group: 'کوهنوردی جمعه' });
  await log(kian.id, 'LOGIN_FAILED', at(0, 9, 58), { username: 'kian.k' });
  await log(negar.id, 'REGISTER', at(0, 10, 11), { code: 'GZR-7K2M-J5AS' });
  await log(nima.id, 'LOGIN', at(0, 10, 24));

  console.log('Demo data is ready. Sign in as ali.dev with your DEMO_PASSWORD.');
};

run()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
